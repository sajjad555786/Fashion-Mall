// Stateless admin authentication using a signed cookie.
//
// express-session keeps sessions in server memory, which does not work on
// Vercel: every request may run on a different serverless instance, so the
// admin got logged out immediately. A signed (HMAC) cookie needs no server
// storage, so it works both locally and on Vercel.

const crypto = require("crypto");

const COOKIE_NAME = "fm_admin";
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // 1 day

function getSecret() {
    if (process.env.SESSION_SECRET) {
        return process.env.SESSION_SECRET;
    }

    // Fallback: derive a private secret from the database URI, which is
    // already secret and differs per deployment. Set SESSION_SECRET to override.
    if (process.env.MONGO_URI) {
        return crypto.createHash("sha256").update("fm-session:" + process.env.MONGO_URI).digest("hex");
    }

    throw new Error("SESSION_SECRET (or MONGO_URI) must be set");
}

function sign(value) {
    return crypto.createHmac("sha256", getSecret()).update(value).digest("base64url");
}

function createToken(adminId) {
    const payload = Buffer.from(JSON.stringify({
        id: adminId,
        exp: Date.now() + MAX_AGE_MS
    })).toString("base64url");

    return payload + "." + sign(payload);
}

function verifyToken(token) {
    if (typeof token !== "string" || !token.includes(".")) {
        return null;
    }

    const [payload, signature] = token.split(".");
    const expected = sign(payload);

    const a = Buffer.from(signature || "");
    const b = Buffer.from(expected);

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return null;
    }

    try {
        const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));

        if (!data.id || !data.exp || data.exp < Date.now()) {
            return null;
        }

        return data;
    } catch {
        return null;
    }
}

function readCookie(req, name) {
    const header = req.headers.cookie;

    if (!header) {
        return null;
    }

    for (const part of header.split(";")) {
        const index = part.indexOf("=");

        if (index === -1) continue;

        if (part.slice(0, index).trim() === name) {
            return decodeURIComponent(part.slice(index + 1).trim());
        }
    }

    return null;
}

function cookieOptions(req) {
    return {
        httpOnly: true,
        sameSite: "lax",
        secure: req.secure, // true on https (Vercel), false on http://localhost
        path: "/"
    };
}

function setAdminCookie(req, res, adminId) {
    res.cookie(COOKIE_NAME, createToken(adminId), {
        ...cookieOptions(req),
        maxAge: MAX_AGE_MS
    });
}

function clearAdminCookie(req, res) {
    res.clearCookie(COOKIE_NAME, cookieOptions(req));
}

function getAdmin(req) {
    return verifyToken(readCookie(req, COOKIE_NAME));
}

function requireAdmin(req, res, next) {
    const admin = getAdmin(req);

    if (!admin) {
        return res.status(401).json({
            success: false,
            message: "Please login as admin first"
        });
    }

    req.admin = admin;
    return next();
}

module.exports = {
    setAdminCookie,
    clearAdminCookie,
    getAdmin,
    requireAdmin
};
