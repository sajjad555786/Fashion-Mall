const mongoose = require("mongoose");

const ORDER_STATUSES = ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"];
const PAYMENT_METHODS = ["COD", "EasyPaisa", "JazzCash"];
const PAYMENT_STATUSES = ["Unpaid", "Paid", "Refunded"];

const orderItemSchema = new mongoose.Schema({
    productId: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String },
    size: { type: String },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    image: { type: String }
}, { _id: false });

const orderSchema = new mongoose.Schema({
    orderNumber: {
        type: String,
        index: true
    },
    customerName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },
    customerPhone: {
        type: String,
        trim: true,
        maxlength: 20
    },
    customerAddress: {
        type: String,
        required: true,
        trim: true,
        maxlength: 300
    },
    items: {
        type: [orderItemSchema],
        validate: (items) => items.length > 0
    },
    totalAmount: {
        type: Number,
        required: true,
        min: 0
    },
    paymentMethod: {
        type: String,
        enum: PAYMENT_METHODS,
        default: "COD"
    },
    // Demo wallet payments only store the wallet number - never a PIN.
    paymentAccount: {
        type: String,
        trim: true,
        maxlength: 20
    },
    paymentStatus: {
        type: String,
        enum: PAYMENT_STATUSES,
        default: "Unpaid"
    },
    transactionId: {
        type: String
    },
    status: {
        type: String,
        enum: ORDER_STATUSES,
        default: "Pending"
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model("Order", orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
module.exports.PAYMENT_METHODS = PAYMENT_METHODS;
module.exports.PAYMENT_STATUSES = PAYMENT_STATUSES;
