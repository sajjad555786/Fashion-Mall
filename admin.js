
const ordersContainer = document.getElementById("orders-container");
const logoutBtn = document.getElementById("logoutBtn");

// Check Admin Session
async function checkAdminSession() {
    try {
        const response = await fetch(
            "http://127.0.0.1:5000/api/admin/check",
            {
                credentials: "include"
            }
        );

        if (!response.ok) {
            window.location.href = "login.html";
            return false;
        }

        return true;

    } catch (error) {
        console.log("Session Error:", error);
        window.location.href = "login.html";
        return false;
    }
}

// Load Orders
async function loadOrders() {
    try {
        const response = await fetch(
            "http://127.0.0.1:5000/api/orders",
            {
                credentials: "include"
            }
        );

        if (response.status === 401 || response.status === 403) {
            window.location.href = "login.html";
            return;
        }

        if (!response.ok) {
            throw new Error("Orders load nahi ho sake.");
        }

        const orders = await response.json();

        document.getElementById("total-orders").textContent =
            orders.length;

        const totalSales = orders.reduce(function(total, order) {
            return total + Number(order.totalAmount || 0);
        }, 0);

        document.getElementById("total-sales").textContent =
            "Rs. " + totalSales.toLocaleString();

        if (orders.length === 0) {
            ordersContainer.innerHTML = "<p>No orders found.</p>";
            return;
        }

        ordersContainer.innerHTML = "";

        orders.forEach(function(order) {
            const orderDiv = document.createElement("div");

            orderDiv.innerHTML = `
                <hr>
                <h3>Customer: ${order.customerName}</h3>
                <p>Address: ${order.customerAddress}</p>
                <h4>Products:</h4>

                ${order.items.map(item => `
                    <p>${item.name} - Rs. ${item.price} x ${item.quantity}</p>
                `).join("")}

                <h3>Total: Rs. ${order.totalAmount}</h3>
                <p>Date: ${new Date(order.createdAt).toLocaleString()}</p>

                <button onclick="deleteOrder('${order._id}')">
                    Delete Order
                </button>
                <br>
            `;

            ordersContainer.appendChild(orderDiv);
        });

    } catch (error) {
        console.log("Orders Error:", error);
        ordersContainer.innerHTML =
            "<p>Orders load nahi ho sake. Server check karein.</p>";
    }
}

// Delete Order
window.deleteOrder = async function(id) {
    if (!confirm("Are you sure you want to delete this order?")) {
        return;
    }

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/api/orders/${id}`,
            {
                method: "DELETE",
                credentials: "include"
            }
        );

        const result = await response.json();

        if (response.status === 401 || response.status === 403) {
            window.location.href = "login.html";
            return;
        }

        if (!response.ok) {
            throw new Error(result.message || "Delete failed");
        }

        alert("Order deleted successfully!");
        loadOrders();

    } catch (error) {
        console.log("Delete Error:", error);
        alert("Delete failed: " + error.message);
    }
};

// Admin Logout
if (logoutBtn) {
    logoutBtn.addEventListener("click", async function() {
        try {
            const response = await fetch(
                "http://127.0.0.1:5000/api/admin/logout",
                {
                    method: "POST",
                    credentials: "include"
                }
            );

            const result = await response.json();

            console.log("Logout Status:", response.status);
            console.log("Logout Result:", result);

            if (!response.ok) {
                throw new Error(result.message || "Logout failed");
            }

            alert("Admin logged out successfully!");
            window.location.href = "login.html";

        } catch (error) {
            console.log("Logout Error:", error);
            alert("Logout failed: " + error.message);
        }
    });
}

// Start Dashboard
checkAdminSession().then(function(isLoggedIn) {
    if (isLoggedIn) {
        loadOrders();
    }
});
