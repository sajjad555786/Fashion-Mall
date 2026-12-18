const express = require("express");
const bcrypt = require("bcryptjs");

const Admin = require("../models/Admin");
const {
    setAdminCookie,
    clearAdminCookie,
    getAdmin
} = require("../middleware/auth");

const router = express.Router();

// Simple in-memory brute-force protection (per IP, per server instance)
const attempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCK_MS = 10 * 60 * 1000;

function isLocked(ip) {
    const entry = attempts.get(ip);

    if (!entry) return false;

    if (entry.lockedUntil && entry.lockedUntil > Date.now()) {
        return true;
    }

    if (entry.lockedUntil) {
        attempts.delete(ip);
    }

    return false;
}

function recordFailure(ip) {
    const entry = attempts.get(ip) || { count: 0, lockedUntil: 0 };
    entry.count += 1;

    if (entry.count >= MAX_ATTEMPTS) {
        entry.lockedUntil = Date.now() + LOCK_MS;
    }

    attempts.set(ip, entry);
}

// POST /api/admin/login
router.post("/login", async (req, res) => {
    try {
        if (isLocked(req.ip)) {
            return res.status(429).json({
                success: false,
                message: "Too many failed attempts. Try again in 10 minutes."
            });
        }

        const { username, password } = req.body || {};

        if (typeof username !== "string" || typeof password !== "string" ||
            !username.trim() || !password) {
            return res.status(400).json({
                success: false,
                message: "Username and password are required"
            });
        }

        const admin = await Admin.findOne({ username: username.trim().toLowerCase() });
        const isMatch = admin ? await bcrypt.compare(password, admin.password) : false;

        if (!isMatch) {
            recordFailure(req.ip);

            return res.status(401).json({
                success: false,
                message: "Invalid username or password"
            });
        }

        attempts.delete(req.ip);
        setAdminCookie(req, res, admin._id.toString());

        return res.json({
            success: true,
            message: "Login successful",
            username: admin.username
        });

    } catch (error) {
        console.error("Admin login error:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed. Please try again."
        });
    }
});

// POST /api/admin/logout
router.post("/logout", (req, res) => {
    clearAdminCookie(req, res);

    return res.json({
        success: true,
        message: "Logout successful"
    });
});

// GET /api/admin/check
router.get("/check", (req, res) => {
    const admin = getAdmin(req);

    if (!admin) {
        return res.status(401).json({ loggedIn: false });
    }

    return res.json({ loggedIn: true });
});

module.exports = router;
