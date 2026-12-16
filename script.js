
const productList = document.getElementById("product-list");
const cartBtn = document.getElementById("cartBtn");
const cartItems = document.getElementById("cart-items");
const cartTotal = document.getElementById("cart-total");

let cart = [];
let currentProducts = [];

// Load products from MongoDB
async function loadProducts() {
    try {
        const response = await fetch("http://127.0.0.1:5000/api/products");

        if (!response.ok) {
            throw new Error("Products load nahi ho sake");
        }

        currentProducts = await response.json();
        showProducts(currentProducts);

    } catch (error) {
        console.log("Products Error:", error);
        productList.innerHTML = "<p>Products load nahi ho sake.</p>";
    }
}

// Display products
function showProducts(products) {
    productList.innerHTML = "";

    if (products.length === 0) {
        productList.innerHTML = "<p>No products found.</p>";
        return;
    }

    products.forEach(function(product) {
        productList.innerHTML += `
            <div class="product-card">
                <img
                    src="${product.image}"
                    alt="${product.name}"
                    loading="lazy"
                >
                <h3>${product.name}</h3>
                <p>Category: ${product.category}</p>
                <p>Price: Rs. ${Number(product.price).toLocaleString()}</p>
                <p>${product.description || ""}</p>
                <button onclick="addToCart('${product._id}')">
                    Add to Cart
                </button>
            </div>
        `;
    });
}

// Category Filtering
window.filterProducts = function(category) {
    document.getElementById("searchInput").value = "";

    if (category === "All") {
        showProducts(currentProducts);
    } else {
        const filteredProducts = currentProducts.filter(function(product) {
            return product.category.toLowerCase() === category.toLowerCase();
        });

        showProducts(filteredProducts);
    }

    document.getElementById("products").scrollIntoView({
        behavior: "smooth"
    });
};

// Category cards
document.querySelectorAll(".category-card").forEach(function(card) {
    card.addEventListener("click", function(event) {
        event.preventDefault();
        filterProducts(card.dataset.category);
    });
});

// Search Products
window.searchProducts = function() {
    const searchValue = document
        .getElementById("searchInput")
        .value.toLowerCase()
        .trim();

    const filteredProducts = currentProducts.filter(function(product) {
        return (
            product.name.toLowerCase().includes(searchValue) ||
            product.category.toLowerCase().includes(searchValue)
        );
    });

    showProducts(filteredProducts);
};

// Add product to cart
window.addToCart = function(productId) {
    const existingProduct = cart.find(function(item) {
        return item._id === productId;
    });

    if (existingProduct) {
        existingProduct.quantity++;
    } else {
        const product = currentProducts.find(function(item) {
            return item._id === productId;
        });

        if (!product) return;

        cart.push({
            _id: product._id,
            name: product.name,
            price: Number(product.price),
            quantity: 1
        });
    }

    updateCart();
};

// Update cart
function updateCart() {
    cartItems.innerHTML = "";

    let total = 0;
    let totalQuantity = 0;

    cart.forEach(function(item) {
        total += item.price * item.quantity;
        totalQuantity += item.quantity;

        cartItems.innerHTML += `
            <div class="cart-item">
                <h3>${item.name}</h3>
                <p>Price: Rs. ${item.price}</p>
                <p>Quantity: ${item.quantity}</p>
                <p>Subtotal: Rs. ${item.price * item.quantity}</p>
                <button onclick="removeFromCart('${item._id}')">
                    Remove
                </button>
            </div>
        `;
    });

    cartTotal.innerText = "Total: Rs. " + total.toLocaleString();
    cartBtn.innerText = "Cart (" + totalQuantity + ")";
}

// Remove product
window.removeFromCart = function(productId) {
    cart = cart.filter(function(item) {
        return item._id !== productId;
    });

    updateCart();
};

// Open cart
cartBtn.addEventListener("click", function() {
    document.getElementById("cart-section").scrollIntoView({
        behavior: "smooth"
    });
});

// Place Order
const checkoutForm = document.getElementById("checkout-form");

checkoutForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    if (cart.length === 0) {
        alert("Your cart is empty!");
        return;
    }

    const customerName = document.getElementById("customer-name").value;
    const customerAddress = document.getElementById("customer-address").value;

    const totalAmount = cart.reduce(function(total, item) {
        return total + item.price * item.quantity;
    }, 0);

    const orderData = {
        customerName: customerName,
        customerAddress: customerAddress,
        items: cart.map(function(item) {
            return {
                productId: item._id,
                name: item.name,
                price: item.price,
                quantity: item.quantity
            };
        }),
        totalAmount: totalAmount
    };

    try {
        const response = await fetch("http://127.0.0.1:5000/api/orders", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(orderData)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Order failed");
        }

        alert("Order placed successfully!");

        cart = [];
        updateCart();
        checkoutForm.reset();

    } catch (error) {
        console.log("Checkout Error:", error);
        alert("Order failed: " + error.message);
    }
});

// Start
loadProducts();
updateCart();
