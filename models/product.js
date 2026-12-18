const mongoose = require("mongoose");

const CATEGORIES = ["Men", "Women", "Kids"];

const productSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    // Original price before discount (optional). Shown as a "Sale" price.
    oldPrice: {
        type: Number,
        min: 0
    },
    category: {
        type: String,
        required: true,
        enum: CATEGORIES
    },
    description: {
        type: String,
        trim: true
    },
    image: {
        type: String,
        required: true
    },
    sizes: {
        type: [String],
        default: []
    },
    rating: {
        type: Number,
        min: 0,
        max: 5,
        default: 4.5
    },
    newArrival: {
        type: Boolean,
        default: false
    },
    stock: {
        type: Number,
        default: 0,
        min: 0
    }
});

module.exports = mongoose.model("Product", productSchema);
module.exports.CATEGORIES = CATEGORIES;
