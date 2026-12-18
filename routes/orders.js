const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/Order");
const Product = require("../models/product");
const { requireAdmin } = require("../middleware/auth");
const { notifyNewOrder } = require("../utils/notify");

const { ORDER_STATUSES, PAYMENT_METHODS } = Order;
const router = express.Router();

const PHONE_RE = /^(\+92|0)3\d{9}$/;   // Pakistani mobile: 03XXXXXXXXX or +923XXXXXXXXX

function isValidId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

function cleanPhone(value) {
    return typeof value === "string" ? value.replace(/[\s-]/g, "") : "";
}

function makeOrderNumber() {
    const date = new Date().toISOString().slice(2, 10).replace(/-/g, "");
    const random = crypto.randomBytes(2).toString("hex").toUpperCase();
    return `FM-${date}-${random}`;
}

function makeTransactionId(method) {
    const prefix = method === "EasyPaisa" ? "EP" : "JC";
    return prefix + Date.now().toString().slice(-8) + crypto.randomBytes(2).toString("hex").toUpperCase();
}

// Sum quantity per product (an order can have the same product in two sizes)
function quantitiesByProduct(items) {
    const totals = new Map();
    for (const item of items) {
        totals.set(item.productId, (totals.get(item.productId) || 0) + item.quantity);
    }
    return totals;
}

async function restock(items) {
    for (const [id, quantity] of quantitiesByProduct(items)) {
        if (isValidId(id)) {
            await Product.updateOne({ _id: id }, { $inc: { stock: quantity } });
        }
    }
}

// Take stock for every product, or nothing at all
async function reserveStock(totals, names = new Map()) {
    const reserved = [];

    try {
        for (const [id, quantity] of totals) {
            const updated = await Product.findOneAndUpdate(
                { _id: id, stock: { $gte: quantity } },
                { $inc: { stock: -quantity } }
            );

            if (!updated) {
                const product = await Product.findById(id).lean();
                const name = names.get(id) || (product && product.name) || "a product";
                const left = product ? product.stock : 0;
                throw Object.assign(new Error(`Only ${left} left of "${name}"`), { status: 409 });
            }

            reserved.push([id, quantity]);
        }
    } catch (error) {
        for (const [id, quantity] of reserved) {
            await Product.updateOne({ _id: id }, { $inc: { stock: quantity } }).catch(() => {});
        }
        throw error;
    }
}

// GET /api/orders - admin only
router.get("/", requireAdmin, async (req, res) => {
    try {
        const orders = await Order.find().sort({ createdAt: -1 }).lean();
        res.set("Cache-Control", "no-store");
        res.json(orders);
    } catch (error) {
        console.error("Get orders error:", error);
        res.status(500).json({ success: false, message: "Failed to load orders" });
    }
});

// POST /api/orders - public (customers)
// Prices and totals are calculated on the server from the database,
// so a customer cannot change the price in the browser.
router.post("/", async (req, res) => {
    try {
        const body = req.body || {};

        const name = typeof body.customerName === "string" ? body.customerName.trim() : "";
        const address = typeof body.customerAddress === "string" ? body.customerAddress.trim() : "";
        const phone = cleanPhone(body.customerPhone);
        const paymentMethod = PAYMENT_METHODS.includes(body.paymentMethod) ? body.paymentMethod : null;
        const paymentAccount = cleanPhone(body.paymentAccount);
        const items = body.items;

        if (name.length < 2 || name.length > 80) {
            return res.status(400).json({ success: false, message: "Please enter your full name" });
        }

        if (!PHONE_RE.test(phone)) {
            return res.status(400).json({ success: false, message: "Please enter a valid mobile number (03XXXXXXXXX)" });
        }

        if (address.length < 10 || address.length > 300) {
            return res.status(400).json({ success: false, message: "Please enter your complete delivery address" });
        }

        if (!paymentMethod) {
            return res.status(400).json({ success: false, message: "Please choose a payment method" });
        }

        if (paymentMethod !== "COD" && !PHONE_RE.test(paymentAccount)) {
            return res.status(400).json({ success: false, message: `Please enter your ${paymentMethod} account number` });
        }

        if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
            return res.status(400).json({ success: false, message: "Your cart is empty" });
        }

        // Validate every line (product + size + quantity)
        const lines = [];

        for (const item of items) {
            const productId = String((item && (item.productId || item._id)) || "");
            const quantity = Number(item && item.quantity);
            const size = typeof (item && item.size) === "string" ? item.size.trim().slice(0, 10) : "";

            if (!isValidId(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
                return res.status(400).json({ success: false, message: "Invalid item in cart" });
            }

            const existing = lines.find((l) => l.productId === productId && l.size === size);
            if (existing) existing.quantity += quantity;
            else lines.push({ productId, size, quantity });
        }

        const totals = quantitiesByProduct(lines);
        const products = await Product.find({ _id: { $in: [...totals.keys()] } }).lean();

        if (products.length !== totals.size) {
            return res.status(400).json({
                success: false,
                message: "Some products in your cart are no longer available. Please refresh the page."
            });
        }

        const byId = new Map(products.map((p) => [String(p._id), p]));

        for (const line of lines) {
            const product = byId.get(line.productId);
            if (product.sizes && product.sizes.length && line.size && !product.sizes.includes(line.size)) {
                return res.status(400).json({ success: false, message: `Size ${line.size} is not available for ${product.name}` });
            }
        }

        await reserveStock(totals, new Map(products.map((p) => [String(p._id), p.name])));

        const orderItems = lines.map((line) => {
            const product = byId.get(line.productId);
            return {
                productId: line.productId,
                name: product.name,
                category: product.category,
                size: line.size || undefined,
                price: product.price,
                quantity: line.quantity,
                image: product.image
            };
        });

        const totalAmount = orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const isWallet = paymentMethod !== "COD";

        let order;

        try {
            order = await Order.create({
                orderNumber: makeOrderNumber(),
                customerName: name,
                customerPhone: phone,
                customerAddress: address,
                items: orderItems,
                totalAmount,
                paymentMethod,
                // DEMO: wallet payments are simulated as successful. No real money moves.
                paymentAccount: isWallet ? paymentAccount : undefined,
                paymentStatus: isWallet ? "Paid" : "Unpaid",
                transactionId: isWallet ? makeTransactionId(paymentMethod) : undefined
            });
        } catch (error) {
            await restock(orderItems).catch(() => {});
            throw error;
        }

        // Optional WhatsApp alert to the shop owner (only if configured in .env)
        await notifyNewOrder(order);

        return res.status(201).json({
            success: true,
            message: "Order placed successfully!",
            order
        });

    } catch (error) {
        if (error.status === 409) {
            return res.status(409).json({ success: false, message: error.message });
        }

        console.error("Create order error:", error);
        return res.status(500).json({ success: false, message: "Order failed. Please try again." });
    }
});

// PATCH /api/orders/:id/status - admin only
// Cancelling returns the items to stock; un-cancelling takes them again.
router.patch("/:id/status", requireAdmin, async (req, res) => {
    try {
        const { status } = req.body || {};

        if (!isValidId(req.params.id)) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        if (!ORDER_STATUSES.includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid status" });
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        const previous = order.status || "Pending";

        if (previous !== "Cancelled" && status === "Cancelled") {
            await restock(order.items);
            if (order.paymentStatus === "Paid") order.paymentStatus = "Refunded";
        }

        if (previous === "Cancelled" && status !== "Cancelled") {
            await reserveStock(quantitiesByProduct(order.items));
            if (order.paymentStatus === "Refunded") order.paymentStatus = "Paid";
        }

        // Cash on delivery is paid when the order is delivered
        if (status === "Delivered" && order.paymentMethod !== "EasyPaisa" && order.paymentMethod !== "JazzCash") {
            order.paymentStatus = "Paid";
        }

        order.status = status;
        await order.save();

        return res.json({ success: true, message: "Status updated", order });

    } catch (error) {
        if (error.status === 409) {
            return res.status(409).json({ success: false, message: error.message });
        }

        console.error("Update status error:", error);
        return res.status(500).json({ success: false, message: "Failed to update status" });
    }
});

// DELETE /api/orders/:id - admin only
// Items of an order that was never delivered or cancelled go back to stock.
router.delete("/:id", requireAdmin, async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        const deleted = await Order.findByIdAndDelete(req.params.id);

        if (!deleted) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        const status = deleted.status || "Pending";
        if (status !== "Delivered" && status !== "Cancelled") {
            await restock(deleted.items).catch(() => {});
        }

        return res.json({ success: true, message: "Order deleted successfully" });

    } catch (error) {
        console.error("Delete order error:", error);
        return res.status(500).json({ success: false, message: "Failed to delete order" });
    }
});

module.exports = router;
