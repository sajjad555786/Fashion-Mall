
const express = require("express");
const router = express.Router();

const Order = require("../models/Order");

console.log("ORDERS ROUTE LOADED");

// Check incoming requests
router.use((req, res, next) => {
    console.log("ORDERS REQUEST:", req.method, req.originalUrl);
    next();
});

// Admin Authentication Middleware
function requireAdmin(req, res, next) {
    if (!req.session || !req.session.adminId) {
        return res.status(401).json({
            message: "Please login as admin first"
        });
    }

    next();
}

// Get all orders - Admin only
router.get("/", requireAdmin, async (req, res) => {
    try {
        const orders = await Order.find().sort({ createdAt: -1 });

        res.json(orders);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// Create new order - Public for customers
router.post("/", async (req, res) => {
    try {
        const {
            customerName,
            customerAddress,
            items,
            totalAmount
        } = req.body;

        if (
            !customerName ||
            !customerAddress ||
            !items ||
            items.length === 0
        ) {
            return res.status(400).json({
                message: "Please provide all order details"
            });
        }

        const newOrder = new Order({
            customerName,
            customerAddress,
            items,
            totalAmount
        });

        const savedOrder = await newOrder.save();

        res.status(201).json({
            message: "Order placed successfully!",
            order: savedOrder
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// Delete an order - Admin only
router.delete("/:id", requireAdmin, async (req, res) => {
    try {
        const deletedOrder = await Order.findByIdAndDelete(
            req.params.id
        );

        if (!deletedOrder) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        res.json({
            message: "Order deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
