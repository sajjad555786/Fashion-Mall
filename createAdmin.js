
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Admin = require("./models/Admin");

async function resetAdmin() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const username = "admin";
        const password = "MallAdmin#2026!";

        const hashedPassword = await bcrypt.hash(password, 10);

        await Admin.findOneAndUpdate(
            { username },
            { username, password: hashedPassword },
            { upsert: true, new: true }
        );

        console.log("Admin password reset successfully!");

    } catch (error) {
        console.log("Error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

resetAdmin();
