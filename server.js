
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const session = require("express-session");

const app = express();

// CORS Middleware
app.use(cors({
    origin: "http://127.0.0.1:5500",
    credentials: true
}));

// JSON Middleware
app.use(express.json());

// Session Middleware
app.use(session({
    secret: process.env.SESSION_SECRET || "fashion-mall-local-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// Request Tracking
app.use((req, res, next) => {
    console.log("REQUEST RECEIVED:", req.method, req.url);
    next();
});

// Home Route
app.get("/", (req, res) => {
    res.send("Fashion Mall Server is Running!");
});

// Direct Admin Test Route
app.get("/api/admin/test", (req, res) => {
    console.log("DIRECT ADMIN TEST WORKING");
    res.send("ADMIN TEST WORKING FROM SERVER");
});

// Products Route
app.use("/api/products", require("./routes/products"));

// Orders Route
app.use("/api/orders", require("./routes/orders"));

// Admin Routes
app.use("/api/admin", require("./routes/admin"));

// Server Port
const PORT = process.env.PORT || 5000;

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB Connected Successfully");

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((error) => {
        console.log("MongoDB Connection Error:", error);
    });
