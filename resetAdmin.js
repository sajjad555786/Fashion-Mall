// Create or reset the admin account.
//
// Usage:
//   npm run reset-admin -- <username> <password>
//   e.g. npm run reset-admin -- admin MyNewPass123
//
// Uses MONGO_URI from .env. To use another env file (e.g. the one pulled from Vercel):
//   PowerShell:  $env:ENV_FILE=".env.vercel.production"; npm run reset-admin -- admin MyNewPass123
//   Git Bash:    ENV_FILE=.env.vercel.production npm run reset-admin -- admin MyNewPass123

require("dotenv").config({ path: process.env.ENV_FILE || ".env" });

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Admin = require("./models/Admin");

async function resetAdmin() {
    const username = (process.argv[2] || "admin").trim().toLowerCase();
    const password = process.argv[3] || process.env.ADMIN_PASSWORD;

    if (!process.env.MONGO_URI) {
        console.error("MONGO_URI is missing in .env");
        process.exitCode = 1;
        return;
    }

    if (!password || password.length < 6) {
        console.error("Usage: npm run reset-admin -- <username> <password>  (password: at least 6 characters)");
        process.exitCode = 1;
        return;
    }

    try {
        await mongoose.connect(process.env.MONGO_URI, { dbName: process.env.MONGO_DB_NAME || "fashionmall" });

        const hashedPassword = await bcrypt.hash(password, 10);

        // Remove any old admin accounts so only this one can log in
        await Admin.deleteMany({ username: { $ne: username } });

        await Admin.findOneAndUpdate(
            { username },
            { username, password: hashedPassword },
            { upsert: true, returnDocument: "after" }
        );

        console.log(`Admin "${username}" is ready. You can now log in at /login.html`);

    } catch (error) {
        console.error("Error:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

resetAdmin();
