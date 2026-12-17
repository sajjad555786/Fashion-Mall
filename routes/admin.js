
const express = require("express");
const router = express.Router();

const bcrypt = require("bcryptjs");
const Admin = require("../models/Admin");

console.log("ADMIN ROUTE LOADED");

// Test Route
router.get("/test", (req, res) => {
    console.log("TEST ROUTE HIT");
    res.send("ADMIN TEST ROUTE WORKING");
});

// Admin Login
router.post("/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        const admin = await Admin.findOne({ username });

        if (!admin) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        const isMatch = await bcrypt.compare(password, admin.password);

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        req.session.adminId = admin._id;

        req.session.save((error) => {
            if (error) {
                return res.status(500).json({
                    message: "Session save failed"
                });
            }

            res.json({ message: "Login successful" });
        });

    } catch (error) {
        console.log("Login Error:", error);
        res.status(500).json({ message: error.message });
    }
});

// Admin Logout
router.post("/logout", (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                message: error.message
            });
        }

        res.clearCookie("connect.sid", { path: "/" });

        res.json({ message: "Logout successful" });
    });
});

// Check Admin Session
router.get("/check", (req, res) => {
    console.log("ADMIN CHECK ROUTE WORKING");

    if (req.session && req.session.adminId) {
        return res.json({ loggedIn: true });
    }

    return res.status(401).json({ loggedIn: false });
});

// Show registered routes
console.log(
    "REGISTERED ADMIN ROUTES:",
    router.stack
        .filter(route => route.route)
        .map(route => route.route.path)
);

module.exports = router;
