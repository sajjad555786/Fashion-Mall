
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const session = require("express-session");

const app = express();

// MongoDB connection cache for Vercel
let cached = global.mongoose;

if (!cached) {
    cached = global.mongoose = {
        conn: null,
        promise: null
    };
}

async function connectDB(req, res, next) {
    try {
        if (cached.conn) {
            return next();
        }

        if (!cached.promise) {
            cached.promise = mongoose.connect(process.env.MONGO_URI)
                .then((mongoose) => mongoose)
                .catch((error) => {
                    cached.promise = null;
                    throw error;
                });
        }

        cached.conn = await cached.promise;
        next();

    } catch (error) {
        console.error("MongoDB Connection Error:", error);
        res.status(500).json({
            message: "Database connection failed"
        });
    }
}

// CORS
app.use(cors({
    origin: [
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    credentials: true
}));

app.use(express.json());

// Session
app.use(session({
    secret: process.env.SESSION_SECRET || "fashion-mall-local-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000
    }
}));

app.use(connectDB);

// Home
app.get("/", (req, res) => {
    res.send("Fashion Mall Server is Running!");
});

// Admin test
app.get("/api/admin/test", (req, res) => {
    res.send("ADMIN TEST WORKING FROM SERVER");
});

// Routes
app.use("/api/products", require("./routes/products"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/admin", require("./routes/admin"));

// Local development only
if (require.main === module) {
    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

// Vercel
module.exports = app;
