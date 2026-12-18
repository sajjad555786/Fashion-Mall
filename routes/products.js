const express = require("express");
const Product = require("../models/product");

const router = express.Router();

// GET /api/products
router.get("/", async (req, res) => {
    try {
        const products = await Product.find().sort({ _id: 1 }).lean();
        res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
        res.json(products);
    } catch (error) {
        console.error("Get products error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch products" });
    }
});

module.exports = router;
