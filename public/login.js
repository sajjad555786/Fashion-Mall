const API = window.API_BASE || "";
const loginForm = document.getElementById("login-form");
const loginBtn = document.getElementById("loginBtn");
const message = document.getElementById("message");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");

function showMessage(text, type) {
    message.textContent = text;
    message.className = type || "";

    if (type === "error") {
        loginForm.classList.remove("shake");
        void loginForm.offsetWidth; // restart animation
        loginForm.classList.add("shake");
    }
}

function setLoading(isLoading) {
    loginBtn.disabled = isLoading;
    loginBtn.classList.toggle("loading", isLoading);
    loginBtn.querySelector(".btn-label").textContent = isLoading ? "Signing in..." : "Login";
}

// Already logged in? Go straight to the dashboard.
fetch(API + "/api/admin/check", { credentials: "include", cache: "no-store" })
    .then((response) => {
        if (response.ok) window.location.replace("admin.html");
    })
    .catch(() => {});

togglePassword.addEventListener("click", () => {
    const show = passwordInput.type === "password";
    passwordInput.type = show ? "text" : "password";
    togglePassword.textContent = show ? "Hide" : "Show";
    togglePassword.setAttribute("aria-label", show ? "Hide password" : "Show password");
});

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = passwordInput.value;

    if (!username || !password) {
        showMessage("Please enter username and password.", "error");
        return;
    }

    setLoading(true);
    showMessage("");

    try {
        const response = await fetch(API + "/api/admin/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ username, password })
        });

        const result = await response.json().catch(() => null);

        if (!result) {
            throw new Error("Server is not responding correctly. Is the server running?");
        }

        if (!response.ok) {
            throw new Error(result.message || "Login failed");
        }

        loginBtn.classList.add("success");
        loginBtn.querySelector(".btn-label").textContent = "✓ Success";
        loginBtn.classList.remove("loading");
        showMessage("Login successful! Redirecting...", "ok");

        setTimeout(() => window.location.replace("admin.html"), 600);

    } catch (error) {
        console.error("Login error:", error);
        setLoading(false);
        showMessage(error.message === "Failed to fetch"
            ? "Cannot reach the server. Is it running?"
            : error.message, "error");
    }
});
