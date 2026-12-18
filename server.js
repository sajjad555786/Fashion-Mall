require("dotenv").config();

const path = require("path");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

// Vercel (and most hosts) sit behind a proxy: trust it so secure cookies work.
app.set("trust proxy", 1);
app.disable("x-powered-by");

// ---------------------------------------------------------------------------
// MongoDB connection (cached so serverless functions reuse it)
// ---------------------------------------------------------------------------
let cached = global.mongoose;

if (!cached) {
    cached = global.mongoose = { conn: null, promise: null };
}

async function connectDB() {
    if (cached.conn && mongoose.connection.readyState === 1) {
        return cached.conn;
    }

    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI environment variable is missing");
    }

    if (!cached.promise) {
        cached.promise = mongoose
            .connect(process.env.MONGO_URI, {
                // Always use the store's database, even if the connection
                // string has no database name (MongoDB would then use "test").
                dbName: process.env.MONGO_DB_NAME || "fashionmall",
                serverSelectionTimeoutMS: 10000
            })
            .catch((error) => {
                cached.promise = null;
                throw error;
            });
    }

    cached.conn = await cached.promise;
    return cached.conn;
}

async function requireDB(req, res, next) {
    try {
        await connectDB();
        return next();
    } catch (error) {
        cached.conn = null;
        cached.promise = null;
        console.error("MongoDB connection error:", error.message);

        return res.status(503).json({
            success: false,
            message: "Database is not available right now. Please try again."
        });
    }
}

// ---------------------------------------------------------------------------
// Middleware
// ---------------------------------------------------------------------------
app.use(cors({
    origin: [
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://localhost:5000",
        "https://fashion-mall-sajo7.vercel.app"
    ],
    credentials: true
}));

app.use(express.json({ limit: "100kb" }));

// Static frontend (used locally; on Vercel the public folder is served directly)
app.use(express.static(path.join(__dirname, "public")));

// ---------------------------------------------------------------------------
// API routes
// ---------------------------------------------------------------------------
app.get("/api/health", (req, res) => {
    res.json({ success: true, message: "Fashion Mall server is running" });
});

app.use("/api/products", requireDB, require("./routes/products"));
app.use("/api/orders", requireDB, require("./routes/orders"));
app.use("/api/admin", requireDB, require("./routes/admin"));

// Unknown API route
app.use("/api", (req, res) => {
    res.status(404).json({ success: false, message: "API route not found" });
});

// Malformed JSON and other unexpected errors
app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ success: false, message: "Invalid JSON body" });
    }

    console.error("Unexpected error:", error);
    return res.status(500).json({ success: false, message: "Something went wrong" });
});

// ---------------------------------------------------------------------------
// Start (local development only; Vercel imports the app)
// ---------------------------------------------------------------------------
if (require.main === module) {
    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
        console.log(`Fashion Mall running at http://localhost:${PORT}`);
    });
}

module.exports = app;
