
const loginForm = document.getElementById("login-form");
const message = document.getElementById("message");

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    if (!username || !password) {
        message.textContent = "Please enter username and password.";
        message.style.color = "red";
        return;
    }

    try {
        message.textContent = "Logging in...";
        message.style.color = "black";

        const response = await fetch(
            "http://127.0.0.1:5000/api/admin/login",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "include",
                body: JSON.stringify({
                    username: username,
                    password: password
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Login failed");
        }

        message.textContent = "Login successful!";
        message.style.color = "green";

        window.location.href = "admin.html";

    } catch (error) {
        console.log("Login Error:", error);

        message.textContent = error.message;
        message.style.color = "red";
    }
});
