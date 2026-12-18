/* =========================================================
   Fashion Mall - Storefront
   ========================================================= */

const API = window.API_BASE || "";
const CART_KEY = "fashionMallCart.v2";
const WISH_KEY = "fashionMallWishlist";
const MAX_QTY = 20;
const CATEGORY_ORDER = ["Men", "Women", "Kids"];
const PHONE_RE = /^(\+92|0)3\d{9}$/;

const FILTER_INFO = {
    All: { eyebrow: "Shop", title: "Our Latest Collection", subtitle: "A mix of our best pieces for everyone" },
    Men: { eyebrow: "Collection", title: "Men's Collection", subtitle: "Suits, jackets, kurtas and everyday essentials" },
    Women: { eyebrow: "Collection", title: "Women's Collection", subtitle: "Dresses, lawn suits, abayas and more" },
    Kids: { eyebrow: "Collection", title: "Kids Collection", subtitle: "Comfy playwear and party outfits for little ones" },
    New: { eyebrow: "Just In", title: "New Arrivals", subtitle: "Fresh styles added this season" },
    Sale: { eyebrow: "Limited Time", title: "Winter Sale", subtitle: "Great pieces at special prices" },
    Wishlist: { eyebrow: "Saved", title: "Your Wishlist", subtitle: "Products you have saved for later" }
};

const HASH_FILTERS = { men: "Men", women: "Women", kids: "Kids", new: "New", sale: "Sale", wishlist: "Wishlist" };

const state = {
    products: [],
    filter: "All",
    search: "",
    sort: "default",
    cart: loadJSON(CART_KEY, []),
    wishlist: loadJSON(WISH_KEY, []),
    quickView: null // { product, size, qty }
};

// ---------- DOM ----------
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const productList = $("#product-list");
const resultCount = $("#resultCount");
const searchInput = $("#searchInput");
const sortSelect = $("#sortSelect");
const cartBtn = $("#cartBtn");
const cartItems = $("#cart-items");
const cartDrawer = $("#cartDrawer");
const overlay = $("#overlay");
const checkoutForm = $("#checkout-form");
const placeOrderBtn = $("#placeOrderBtn");
const successModal = $("#successModal");
const quickView = $("#quickView");
const infoModal = $("#infoModal");

// ---------- Helpers ----------
function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatPrice(amount) {
    return "Rs. " + Number(amount || 0).toLocaleString("en-PK");
}

function imageUrl(url, width) {
    const value = String(url || "");
    if (!value.includes("images.unsplash.com")) return value;
    return value.replace(/([?&])w=\d+/, "$1w=" + width);
}

function debounce(fn, delay) {
    let timer;
    return (...args) => {
        clearTimeout(timer);
        timer = setTimeout(() => fn(...args), delay);
    };
}

function loadJSON(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return Array.isArray(value) ? value : fallback;
    } catch {
        return fallback;
    }
}

function saveJSON(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // storage full or disabled - still works for this visit
    }
}

function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function toast(message, type = "") {
    const wrap = $("#toastWrap");
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.innerHTML = `<span class="dot"></span><span>${escapeHtml(message)}</span>`;
    wrap.appendChild(el);

    while (wrap.children.length > 3) wrap.firstElementChild.remove();

    setTimeout(() => {
        el.classList.add("hide");
        el.addEventListener("animationend", () => el.remove(), { once: true });
    }, 2600);
}

function stars(rating) {
    const value = Math.round(Number(rating || 0));
    return "★".repeat(value) + "☆".repeat(Math.max(0, 5 - value));
}

function isOnSale(product) {
    return Number(product.oldPrice) > Number(product.price);
}

function discountPercent(product) {
    return Math.round((1 - product.price / product.oldPrice) * 100);
}

function lockScroll(lock) {
    document.body.classList.toggle("no-scroll", lock);
}

function findProduct(id) {
    return state.products.find((p) => p._id === id);
}

// ---------- Products ----------
function showSkeletons(count = 8) {
    productList.innerHTML = Array.from({ length: count }, () => `
        <div class="skeleton">
            <div class="skeleton-img"></div>
            <div class="skeleton-line"></div>
            <div class="skeleton-line short"></div>
        </div>
    `).join("");
}

async function loadProducts() {
    showSkeletons();
    resultCount.textContent = "";

    try {
        const response = await fetch(API + "/api/products");

        if (!response.ok) {
            throw new Error("Request failed with status " + response.status);
        }

        const data = await response.json();
        state.products = Array.isArray(data) ? data : [];

        updateCategoryCounts();
        syncCartWithProducts();
        renderProducts();
        renderCart();
        renderWishCount();

    } catch (error) {
        console.error("Products error:", error);
        resultCount.textContent = "";
        productList.innerHTML = `
            <div class="empty-state">
                <span class="emoji">⚠️</span>
                <p><strong>Could not load products.</strong></p>
                <p>Make sure the server is running (<code>npm start</code>) and open
                   <a href="http://localhost:5000">http://localhost:5000</a>.</p>
                <button class="btn btn-gold" type="button" id="retryBtn">Try Again</button>
            </div>
        `;
        $("#retryBtn").addEventListener("click", loadProducts);
    }
}

function updateCategoryCounts() {
    $("#statProducts").textContent = state.products.length + "+";

    $$("[data-count]").forEach((el) => {
        const count = state.products.filter((p) => p.category === el.dataset.count).length;
        if (count) el.textContent = `${count} styles to explore`;
    });
}

// Featured order: mix categories (Men, Women, Kids, Men, Women, Kids, ...)
function mixCategories(list) {
    const groups = CATEGORY_ORDER.map((c) => list.filter((p) => p.category === c));
    const others = list.filter((p) => !CATEGORY_ORDER.includes(p.category));
    const mixed = [];
    const longest = Math.max(0, ...groups.map((g) => g.length));

    for (let i = 0; i < longest; i++) {
        groups.forEach((group) => {
            if (group[i]) mixed.push(group[i]);
        });
    }

    return mixed.concat(others);
}

function getVisibleProducts() {
    const search = state.search.toLowerCase();

    let list = state.products.filter((product) => {
        switch (state.filter) {
            case "All": return true;
            case "New": return product.newArrival;
            case "Sale": return isOnSale(product);
            case "Wishlist": return state.wishlist.includes(product._id);
            default: return product.category === state.filter;
        }
    });

    if (search) {
        list = list.filter((product) =>
            [product.name, product.category, product.description]
                .some((field) => String(field || "").toLowerCase().includes(search)));
    }

    switch (state.sort) {
        case "price-asc": return [...list].sort((a, b) => a.price - b.price);
        case "price-desc": return [...list].sort((a, b) => b.price - a.price);
        case "rating": return [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
        case "name": return [...list].sort((a, b) => a.name.localeCompare(b.name));
        default: return state.filter === "All" || state.filter === "New" || state.filter === "Sale"
            ? mixCategories(list)
            : list;
    }
}

function productBadge(product) {
    const stock = Number(product.stock);

    if (stock <= 0) return `<span class="badge out">Sold Out</span>`;
    if (isOnSale(product)) return `<span class="badge sale">-${discountPercent(product)}%</span>`;
    if (product.newArrival) return `<span class="badge new">New</span>`;
    if (stock <= 5) return `<span class="badge low">Only ${stock} left</span>`;
    return "";
}

function priceHtml(product) {
    return isOnSale(product)
        ? `<span class="price">${formatPrice(product.price)}</span><s class="old-price">${formatPrice(product.oldPrice)}</s>`
        : `<span class="price">${formatPrice(product.price)}</span>`;
}

function renderListHeading() {
    const info = FILTER_INFO[state.filter] || FILTER_INFO.All;
    $("#listEyebrow").textContent = info.eyebrow;
    $("#listTitle").textContent = info.title;
    $("#listSubtitle").textContent = info.subtitle;

    $$(".chip").forEach((chip) => chip.classList.toggle("active", chip.dataset.filter === state.filter));
    $$(".main-nav [data-filter]").forEach((link) => link.classList.toggle("active", link.dataset.filter === state.filter));
}

function renderProducts() {
    renderListHeading();

    const products = getVisibleProducts();
    const total = state.products.length;

    resultCount.textContent = state.filter === "All" && !state.search
        ? `Showing all ${total} products`
        : `Showing ${products.length} of ${total} products`;

    if (products.length === 0) {
        const isWishlist = state.filter === "Wishlist" && !state.search;
        productList.innerHTML = `
            <div class="empty-state">
                <span class="emoji">${isWishlist ? "♡" : "🔍"}</span>
                <p>${isWishlist
                    ? "Your wishlist is empty. Tap the heart on any product to save it."
                    : `No products found${state.search ? ` for "<strong>${escapeHtml(state.search)}</strong>"` : ""}.`}</p>
                <button class="btn btn-gold" type="button" data-reset>Show All Products</button>
            </div>
        `;
        return;
    }

    productList.innerHTML = products.map((product, index) => {
        const id = escapeHtml(product._id);
        const soldOut = Number(product.stock) <= 0;
        const wished = state.wishlist.includes(product._id);

        return `
            <article class="product-card" style="animation-delay:${Math.min(index, 12) * 50}ms">
                <div class="product-image" data-view="${id}">
                    <img src="${escapeHtml(imageUrl(product.image, 600))}" alt="${escapeHtml(product.name)}" loading="lazy">
                    ${productBadge(product)}
                    <button class="wish-btn ${wished ? "active" : ""}" type="button" data-wish="${id}"
                            aria-label="${wished ? "Remove from" : "Add to"} wishlist">${wished ? "♥" : "♡"}</button>
                    <button class="quick-add" type="button" data-view="${id}">
                        ${soldOut ? "Sold Out" : "Quick View"}
                    </button>
                </div>
                <div class="product-info">
                    <span class="product-cat">${escapeHtml(product.category)}</span>
                    <h3 data-view="${id}">${escapeHtml(product.name)}</h3>
                    <div class="mini-rating"><span>${stars(product.rating)}</span> ${Number(product.rating || 0).toFixed(1)}</div>
                    <div class="product-bottom">
                        <div class="price-wrap">${priceHtml(product)}</div>
                        <button class="add-btn" type="button" data-add="${id}"
                                aria-label="Add ${escapeHtml(product.name)} to cart" ${soldOut ? "disabled" : ""}>+</button>
                    </div>
                </div>
            </article>
        `;
    }).join("");

    productList.querySelectorAll(".product-image img").forEach((img) => {
        if (img.complete) {
            img.classList.add("loaded");
        } else {
            img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
            img.addEventListener("error", () => img.classList.add("loaded"), { once: true });
        }
    });
}

function setFilter(filter, { scroll = true, updateHash = true } = {}) {
    state.filter = FILTER_INFO[filter] ? filter : "All";
    state.search = "";
    searchInput.value = "";

    renderProducts();
    closeMenu();

    if (updateHash) {
        const hash = state.filter === "All" ? "#products" : "#" + state.filter.toLowerCase();
        history.replaceState(null, "", hash);
    }

    if (scroll) {
        $("#products").scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
}

function applyHash() {
    const key = window.location.hash.replace("#", "").toLowerCase();
    if (HASH_FILTERS[key]) {
        setFilter(HASH_FILTERS[key], { updateHash: false });
    }
}

// ---------- Wishlist ----------
function toggleWish(productId, button) {
    const index = state.wishlist.indexOf(productId);
    const product = findProduct(productId);

    if (index === -1) {
        state.wishlist.push(productId);
        toast(`${product ? product.name : "Product"} saved to wishlist`, "success");
    } else {
        state.wishlist.splice(index, 1);
        toast("Removed from wishlist");
    }

    saveJSON(WISH_KEY, state.wishlist);
    renderWishCount();

    if (button) {
        const active = state.wishlist.includes(productId);
        button.classList.toggle("active", active);
        button.textContent = active ? "♥" : "♡";
        button.classList.remove("pop");
        void button.offsetWidth;
        button.classList.add("pop");
    }

    if (state.filter === "Wishlist") renderProducts();
}

function renderWishCount() {
    state.wishlist = state.wishlist.filter((id) => !state.products.length || findProduct(id));
    $("#wishCount").textContent = state.wishlist.length;
    $("#wishCount").classList.toggle("show", state.wishlist.length > 0);
}

// ---------- Quick view ----------
function openQuickView(productId) {
    const product = findProduct(productId);
    if (!product) return;

    const sizes = Array.isArray(product.sizes) ? product.sizes : [];
    state.quickView = { product, size: sizes.length === 1 ? sizes[0] : "", qty: 1 };

    $("#qvImage").src = imageUrl(product.image, 900);
    $("#qvImage").alt = product.name;
    $("#qvCategory").textContent = product.category + (product.newArrival ? " • New Arrival" : "");
    $("#qvName").textContent = product.name;
    $("#qvRating").innerHTML = `<span>${stars(product.rating)}</span> ${Number(product.rating || 0).toFixed(1)} rating`;
    $("#qvPrice").innerHTML = priceHtml(product) +
        (isOnSale(product) ? `<span class="badge sale inline">Save ${discountPercent(product)}%</span>` : "");
    $("#qvDesc").textContent = product.description || "";

    $("#qvSizesWrap").classList.toggle("hidden", sizes.length === 0);
    $("#qvSizes").innerHTML = sizes.map((size) => `
        <button type="button" class="size-btn ${size === state.quickView.size ? "active" : ""}" data-size="${escapeHtml(size)}">${escapeHtml(size)}</button>
    `).join("");
    $("#qvSizeHint").textContent = state.quickView.size ? "" : "— please choose";

    const stock = Number(product.stock);
    $("#qvStock").textContent = stock <= 0 ? "Out of stock" : stock <= 5 ? `Hurry! Only ${stock} left in stock` : "In stock";
    $("#qvStock").className = "qv-stock " + (stock <= 0 ? "out" : stock <= 5 ? "low" : "ok");
    $("#qvAdd").disabled = stock <= 0;
    $("#qvAdd").textContent = stock <= 0 ? "Sold Out" : "Add to Cart";

    updateQvQty();
    updateQvWish();

    quickView.classList.add("show");
    quickView.setAttribute("aria-hidden", "false");
    lockScroll(true);
}

function closeQuickView() {
    if (!quickView.classList.contains("show")) return;
    quickView.classList.remove("show");
    quickView.setAttribute("aria-hidden", "true");
    state.quickView = null;
    if (!cartDrawer.classList.contains("open")) lockScroll(false);
}

function updateQvQty() {
    $("#qvQty").textContent = state.quickView ? state.quickView.qty : 1;
}

function updateQvWish() {
    if (!state.quickView) return;
    const active = state.wishlist.includes(state.quickView.product._id);
    $("#qvWish").textContent = active ? "♥" : "♡";
    $("#qvWish").classList.toggle("active", active);
}

function addFromQuickView() {
    const qv = state.quickView;
    if (!qv) return;

    const sizes = qv.product.sizes || [];

    if (sizes.length && !qv.size) {
        $("#qvSizes").classList.remove("shake");
        void $("#qvSizes").offsetWidth;
        $("#qvSizes").classList.add("shake");
        $("#qvSizeHint").textContent = "— please choose a size";
        toast("Please choose a size", "error");
        return;
    }

    const added = addToCart(qv.product._id, qv.size, qv.qty, $("#qvImage"));
    if (added) closeQuickView();
}

// ---------- Cart ----------
function lineKey(id, size) {
    return id + "|" + (size || "");
}

function quantityInCart(productId) {
    return state.cart.filter((i) => i._id === productId).reduce((sum, i) => sum + i.quantity, 0);
}

function maxQtyFor(productId) {
    const product = findProduct(productId);
    const stock = product ? Number(product.stock) : MAX_QTY;
    return Math.max(0, Math.min(MAX_QTY, Number.isFinite(stock) ? stock : MAX_QTY));
}

function saveCart() {
    saveJSON(CART_KEY, state.cart);
}

// Keep the saved cart in sync with the latest prices, stock and removed products
function syncCartWithProducts() {
    const before = state.cart.length;

    state.cart = state.cart
        .filter((item) => item && findProduct(item._id))
        .map((item) => {
            const product = findProduct(item._id);
            return {
                ...item,
                key: lineKey(item._id, item.size),
                name: product.name,
                price: Number(product.price),
                oldPrice: Number(product.oldPrice) || 0,
                image: product.image,
                quantity: Math.max(1, Math.min(Number(item.quantity) || 1, maxQtyFor(item._id)))
            };
        })
        .filter((item) => maxQtyFor(item._id) > 0);

    if (state.cart.length !== before) {
        toast("Some items in your cart are no longer available");
    }

    saveCart();
}

function cartTotals() {
    return state.cart.reduce((totals, item) => {
        totals.quantity += item.quantity;
        totals.amount += item.price * item.quantity;
        if (item.oldPrice > item.price) totals.savings += (item.oldPrice - item.price) * item.quantity;
        return totals;
    }, { quantity: 0, amount: 0, savings: 0 });
}

function addToCart(productId, size, quantity, sourceImage) {
    const product = findProduct(productId);
    if (!product) return false;

    const max = maxQtyFor(productId);
    const inCart = quantityInCart(productId);

    if (inCart + quantity > max) {
        toast(max === 0 ? "This product is sold out" : `Only ${max} available (you have ${inCart} in cart)`, "error");
        return false;
    }

    const key = lineKey(productId, size);
    const existing = state.cart.find((item) => item.key === key);

    if (existing) {
        existing.quantity += quantity;
    } else {
        state.cart.push({
            key,
            _id: product._id,
            name: product.name,
            price: Number(product.price),
            oldPrice: Number(product.oldPrice) || 0,
            image: product.image,
            size: size || "",
            quantity
        });
    }

    saveCart();
    renderCart();
    flyToCart(sourceImage);
    toast(`${product.name}${size ? ` (${size})` : ""} added to cart`, "success");
    return true;
}

// "+" on a card: add directly if the product has one size, otherwise choose a size
function quickAdd(productId, button) {
    const product = findProduct(productId);
    if (!product) return;

    const sizes = product.sizes || [];

    if (sizes.length > 1) {
        openQuickView(productId);
        return;
    }

    const card = button.closest(".product-card");
    const added = addToCart(productId, sizes[0] || "", 1, card && card.querySelector("img"));

    if (added) {
        button.classList.add("added");
        button.textContent = "✓";
        setTimeout(() => {
            button.classList.remove("added");
            button.textContent = "+";
        }, 1000);
    }
}

function changeQty(key, delta) {
    const item = state.cart.find((i) => i.key === key);
    if (!item) return;

    const next = item.quantity + delta;

    if (next < 1) {
        removeFromCart(key);
        return;
    }

    if (delta > 0 && quantityInCart(item._id) + delta > maxQtyFor(item._id)) {
        toast(`Only ${maxQtyFor(item._id)} available`, "error");
        return;
    }

    item.quantity = next;
    saveCart();
    renderCart();
}

function removeFromCart(key) {
    const row = cartItems.querySelector(`[data-row="${CSS.escape(key)}"]`);

    const finish = () => {
        state.cart = state.cart.filter((item) => item.key !== key);
        saveCart();
        renderCart();
    };

    if (row && !prefersReducedMotion()) {
        row.classList.add("removing");
        row.addEventListener("animationend", finish, { once: true });
    } else {
        finish();
    }
}

function renderCart() {
    const { quantity, amount, savings } = cartTotals();

    $("#cartCount").textContent = quantity;
    $("#cartSubtotal").textContent = formatPrice(amount + savings);
    $("#cartSavings").textContent = "− " + formatPrice(savings);
    $("#savingsRow").classList.toggle("hidden", savings === 0);
    $("#cart-total").textContent = formatPrice(amount);
    $("#checkoutTotal").textContent = formatPrice(amount);
    $("#checkoutBtn").disabled = quantity === 0;

    if (state.cart.length === 0) {
        cartItems.innerHTML = `
            <div class="cart-empty">
                <span class="emoji">🛍️</span>
                <p><strong>Your cart is empty.</strong></p>
                <p>Add something you love!</p>
                <button class="btn btn-gold" type="button" data-close-cart>Start Shopping</button>
            </div>
        `;

        if (!$("#stepCheckout").classList.contains("hidden")) showStep("cart");
        return;
    }

    cartItems.innerHTML = state.cart.map((item) => {
        const key = escapeHtml(item.key);

        return `
            <div class="cart-item" data-row="${key}">
                <img src="${escapeHtml(imageUrl(item.image, 200))}" alt="${escapeHtml(item.name)}">
                <div>
                    <h4>${escapeHtml(item.name)}</h4>
                    <p class="item-price">${item.size ? `Size: <b>${escapeHtml(item.size)}</b> • ` : ""}${formatPrice(item.price)}</p>
                    <div class="qty">
                        <button type="button" data-qty="-1" data-key="${key}" aria-label="Decrease quantity">−</button>
                        <span>${item.quantity}</span>
                        <button type="button" data-qty="1" data-key="${key}" aria-label="Increase quantity">+</button>
                    </div>
                </div>
                <div class="item-right">
                    <strong>${formatPrice(item.price * item.quantity)}</strong>
                    <button class="remove-btn" type="button" data-remove="${key}">Remove</button>
                </div>
            </div>
        `;
    }).join("");
}

// A small copy of the image flies into the cart button
function flyToCart(img) {
    cartBtn.classList.remove("bump");

    if (!img || prefersReducedMotion() || !img.getBoundingClientRect().width) {
        void cartBtn.offsetWidth;
        cartBtn.classList.add("bump");
        return;
    }

    const from = img.getBoundingClientRect();
    const to = cartBtn.getBoundingClientRect();
    const size = 80;

    const flyer = document.createElement("img");
    flyer.src = img.currentSrc || img.src;
    flyer.className = "fly-img";
    flyer.style.width = size + "px";
    flyer.style.height = size + "px";
    flyer.style.left = from.left + from.width / 2 - size / 2 + "px";
    flyer.style.top = from.top + from.height / 2 - size / 2 + "px";
    document.body.appendChild(flyer);

    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            flyer.style.transform = `translate(${dx}px, ${dy}px) scale(0.2)`;
            flyer.style.opacity = "0.4";
        });
    });

    const done = () => {
        flyer.remove();
        void cartBtn.offsetWidth;
        cartBtn.classList.add("bump");
    };

    flyer.addEventListener("transitionend", done, { once: true });
    setTimeout(() => flyer.isConnected && done(), 1200);
}

// ---------- Drawer ----------
function showStep(step) {
    $("#stepCart").classList.toggle("hidden", step !== "cart");
    $("#stepCheckout").classList.toggle("hidden", step !== "checkout");
    $("#drawerTitle").textContent = step === "cart" ? "Your Cart" : "Checkout";
}

function openCart() {
    closeMenu();
    showStep("cart");
    cartDrawer.classList.add("open");
    cartDrawer.setAttribute("aria-hidden", "false");
    overlay.classList.add("show");
    lockScroll(true);
}

function closeCart() {
    if (!cartDrawer.classList.contains("open")) return;
    cartDrawer.classList.remove("open");
    cartDrawer.setAttribute("aria-hidden", "true");
    overlay.classList.remove("show");
    lockScroll(false);
}

// ---------- Mobile menu ----------
function closeMenu() {
    $("#mainNav").classList.remove("open");
    $("#menuBtn").classList.remove("open");
    $("#menuBtn").setAttribute("aria-expanded", "false");
}

// ---------- Checkout ----------
function selectedPayment() {
    const checked = checkoutForm.querySelector("input[name=payment]:checked");
    return checked ? checked.value : "COD";
}

function updatePaymentUI() {
    const method = selectedPayment();
    const isWallet = method !== "COD";

    $("#walletBox").classList.toggle("hidden", !isWallet);
    $("#walletLabel").textContent = `${method} Account Number`;

    if (isWallet && !$("#wallet-number").value) {
        $("#wallet-number").value = $("#customer-phone").value;
    }

    placeOrderBtn.querySelector(".btn-label").textContent = isWallet ? `Pay with ${method}` : "Place Order";
}

function validateField(input, isValid) {
    input.classList.toggle("invalid", !isValid);

    if (!isValid) {
        input.style.animation = "none";
        void input.offsetWidth;
        input.style.animation = "";
    }

    return isValid;
}

function showPaying(method, show) {
    const box = $("#payingBox");
    box.classList.toggle("hidden", !show);
    if (!show) return;

    const logo = $("#payingLogo");
    logo.textContent = method === "EasyPaisa" ? "e" : "J";
    logo.className = "paying-logo " + method.toLowerCase();
    $("#payingText").textContent = `Connecting to ${method}...`;

    setTimeout(() => {
        if (!box.classList.contains("hidden")) $("#payingText").textContent = "Confirming payment...";
    }, 900);
}

async function placeOrder(event) {
    event.preventDefault();

    if (state.cart.length === 0) {
        toast("Your cart is empty!", "error");
        return;
    }

    const nameInput = $("#customer-name");
    const phoneInput = $("#customer-phone");
    const addressInput = $("#customer-address");
    const walletInput = $("#wallet-number");

    const customerName = nameInput.value.trim();
    const customerPhone = phoneInput.value.replace(/[\s-]/g, "");
    const customerAddress = addressInput.value.trim();
    const paymentMethod = selectedPayment();
    const paymentAccount = walletInput.value.replace(/[\s-]/g, "");
    const isWallet = paymentMethod !== "COD";

    const ok = [
        validateField(nameInput, customerName.length >= 2),
        validateField(phoneInput, PHONE_RE.test(customerPhone)),
        validateField(addressInput, customerAddress.length >= 10),
        !isWallet || validateField(walletInput, PHONE_RE.test(paymentAccount))
    ].every(Boolean);

    if (!ok) {
        toast(!PHONE_RE.test(customerPhone) || (isWallet && !PHONE_RE.test(paymentAccount))
            ? "Mobile number must be like 03001234567"
            : "Please fill in the highlighted fields", "error");
        return;
    }

    placeOrderBtn.disabled = true;
    placeOrderBtn.classList.add("loading");
    placeOrderBtn.querySelector(".btn-label").textContent = isWallet ? "Processing payment..." : "Placing order...";

    try {
        const request = fetch(API + "/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                customerName,
                customerPhone,
                customerAddress,
                paymentMethod,
                paymentAccount: isWallet ? paymentAccount : undefined,
                items: state.cart.map((item) => ({
                    productId: item._id,
                    size: item.size || undefined,
                    quantity: item.quantity
                }))
            })
        });

        if (isWallet) {
            showPaying(paymentMethod, true);
            await new Promise((resolve) => setTimeout(resolve, 1800)); // demo payment animation
        }

        const response = await request;
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(result.message || "Order failed. Please try again.");
        }

        state.cart = [];
        saveCart();
        renderCart();
        checkoutForm.reset();
        updatePaymentUI();
        closeCart();
        showSuccess(result.order);

        loadProductsQuietly(); // refresh stock numbers

    } catch (error) {
        console.error("Checkout error:", error);
        toast(error.message === "Failed to fetch" ? "Cannot reach the server. Please try again." : error.message, "error");

    } finally {
        showPaying("", false);
        placeOrderBtn.disabled = false;
        placeOrderBtn.classList.remove("loading");
        updatePaymentUI();
    }
}

async function loadProductsQuietly() {
    try {
        const response = await fetch(API + "/api/products", { cache: "no-store" });
        if (!response.ok) return;
        state.products = await response.json();
        renderProducts();
    } catch {
        // ignore
    }
}

// ---------- Success modal ----------
function showSuccess(order) {
    $("#orderNumber").textContent = "#" + (order.orderNumber || String(order._id).slice(-6).toUpperCase());
    $("#orderName").textContent = order.customerName;

    const method = order.paymentMethod || "COD";
    $("#paymentResult").innerHTML = method === "COD"
        ? `<span class="pay-chip cod">💵 Cash on Delivery</span><span>Please keep <b>${formatPrice(order.totalAmount)}</b> ready at delivery.</span>`
        : `<span class="pay-chip ${method.toLowerCase()}">✓ Paid with ${escapeHtml(method)}</span><span>Transaction ID: <b>${escapeHtml(order.transactionId || "-")}</b></span>`;

    $("#orderSummary").innerHTML = order.items.map((item) => `
        <div><span>${escapeHtml(item.name)}${item.size ? ` <em>(${escapeHtml(item.size)})</em>` : ""} × ${item.quantity}</span><span>${formatPrice(item.price * item.quantity)}</span></div>
    `).join("") + `
        <div class="sum-total"><span>Total</span><span>${formatPrice(order.totalAmount)}</span></div>
    `;

    successModal.classList.add("show");
    successModal.setAttribute("aria-hidden", "false");
    lockScroll(true);

    launchConfetti();
}

function closeSuccess() {
    if (!successModal.classList.contains("show")) return;
    successModal.classList.remove("show");
    successModal.setAttribute("aria-hidden", "true");
    lockScroll(false);
}

function launchConfetti() {
    if (prefersReducedMotion()) return;

    const canvas = $("#confetti");
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;

    canvas.width = rect.width * ratio;
    canvas.height = rect.height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const colors = ["#c9a24b", "#1f9d55", "#0f0f10", "#e8c77a", "#d64545"];
    const pieces = Array.from({ length: 120 }, () => ({
        x: rect.width / 2,
        y: rect.height / 3,
        vx: (Math.random() - 0.5) * 12,
        vy: Math.random() * -10 - 3,
        size: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.3
    }));

    const start = performance.now();

    function frame(now) {
        const elapsed = now - start;
        ctx.clearRect(0, 0, rect.width, rect.height);

        pieces.forEach((p) => {
            p.vy += 0.3;
            p.vx *= 0.99;
            p.x += p.vx;
            p.y += p.vy;
            p.rotation += p.spin;

            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - elapsed / 2200);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
            ctx.restore();
        });

        if (elapsed < 2200) requestAnimationFrame(frame);
        else ctx.clearRect(0, 0, rect.width, rect.height);
    }

    requestAnimationFrame(frame);
}

// ---------- Info modal (footer links) ----------
const INFO = {
    shipping: ["Shipping & Delivery", `
        <p>🚚 <b>Free delivery</b> on all orders across Pakistan.</p>
        <p>Lahore, Karachi & Islamabad: 2–3 working days. Other cities: 3–5 working days.</p>
        <p>You will receive a call to confirm your order before dispatch.</p>`],
    returns: ["Returns & Exchange", `
        <p>↩️ Return or exchange any unused item within <b>7 days</b> of delivery.</p>
        <p>Items must have original tags and packaging. Sale items can be exchanged for size only.</p>`],
    payment: ["Payment Methods", `
        <p>💵 <b>Cash on Delivery</b> — pay the rider when your order arrives.</p>
        <p>📱 <b>EasyPaisa</b> and <b>JazzCash</b> — pay instantly from your mobile wallet.</p>
        <p class="muted">This is a university demo store: wallet payments are simulated and no real money is charged.</p>`],
    sizes: ["Size Guide", `
        <table class="size-table">
            <tr><th>Size</th><th>Chest (in)</th><th>Waist (in)</th></tr>
            <tr><td>XS</td><td>32–34</td><td>26–28</td></tr>
            <tr><td>S</td><td>35–37</td><td>29–31</td></tr>
            <tr><td>M</td><td>38–40</td><td>32–34</td></tr>
            <tr><td>L</td><td>41–43</td><td>35–37</td></tr>
            <tr><td>XL</td><td>44–46</td><td>38–40</td></tr>
        </table>
        <p class="muted">Kids sizes are by age (e.g. 4–5Y). Baby sizes are by months.</p>`]
};

function openInfo(key) {
    const info = INFO[key];
    if (!info) return;
    $("#infoTitle").textContent = info[0];
    $("#infoBody").innerHTML = info[1];
    infoModal.classList.add("show");
    infoModal.setAttribute("aria-hidden", "false");
    lockScroll(true);
}

function closeInfo() {
    if (!infoModal.classList.contains("show")) return;
    infoModal.classList.remove("show");
    infoModal.setAttribute("aria-hidden", "true");
    lockScroll(false);
}

// ---------- Page effects ----------
function setupReveal() {
    const items = $$(".reveal");

    if (!("IntersectionObserver" in window)) {
        items.forEach((el) => el.classList.add("visible"));
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add("visible");
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });

    items.forEach((el, i) => {
        el.style.transitionDelay = (i % 4) * 80 + "ms";
        observer.observe(el);
    });
}

// ---------- Events ----------
productList.addEventListener("click", (event) => {
    const wish = event.target.closest("[data-wish]");
    if (wish) {
        event.stopPropagation();
        toggleWish(wish.dataset.wish, wish);
        return;
    }

    const add = event.target.closest("[data-add]");
    if (add) {
        quickAdd(add.dataset.add, add);
        return;
    }

    const view = event.target.closest("[data-view]");
    if (view) {
        openQuickView(view.dataset.view);
        return;
    }

    if (event.target.closest("[data-reset]")) {
        setFilter("All", { scroll: false });
    }
});

cartItems.addEventListener("click", (event) => {
    const qtyButton = event.target.closest("[data-qty]");
    if (qtyButton) {
        changeQty(qtyButton.dataset.key, Number(qtyButton.dataset.qty));
        return;
    }

    const removeButton = event.target.closest("[data-remove]");
    if (removeButton) {
        removeFromCart(removeButton.dataset.remove);
        return;
    }

    if (event.target.closest("[data-close-cart]")) {
        closeCart();
        setFilter("All");
    }
});

$("#filterChips").addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (chip) setFilter(chip.dataset.filter, { scroll: false });
});

// Every link/button with data-filter (nav, hero, category cards, footer, promo)
document.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-filter]");
    if (!link) return;
    event.preventDefault();
    setFilter(link.dataset.filter);
});

$$("[data-home]").forEach((link) => link.addEventListener("click", (event) => {
    event.preventDefault();
    closeMenu();
    history.replaceState(null, "", "#top");
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}));

document.addEventListener("click", (event) => {
    const info = event.target.closest("[data-info]");
    if (info) {
        event.preventDefault();
        openInfo(info.dataset.info);
    }
});

searchInput.addEventListener("input", debounce(() => {
    state.search = searchInput.value.trim();
    renderProducts();
}, 200));

sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    renderProducts();
});

$("#searchToggle").addEventListener("click", () => {
    $("#products").scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
    setTimeout(() => searchInput.focus({ preventScroll: true }), 500);
});

$("#wishlistBtn").addEventListener("click", () => setFilter("Wishlist"));

cartBtn.addEventListener("click", openCart);
$("#closeCart").addEventListener("click", closeCart);
overlay.addEventListener("click", () => {
    closeCart();
    closeMenu();
});
$("#checkoutBtn").addEventListener("click", () => {
    showStep("checkout");
    setTimeout(() => $("#customer-name").focus(), 350);
});
$("#backToCart").addEventListener("click", () => showStep("cart"));
checkoutForm.addEventListener("submit", placeOrder);
checkoutForm.addEventListener("input", (event) => event.target.classList.remove("invalid"));
checkoutForm.addEventListener("change", (event) => {
    if (event.target.name === "payment") updatePaymentUI();
});

// Quick view
$("#qvClose").addEventListener("click", closeQuickView);
quickView.addEventListener("click", (event) => {
    if (event.target === quickView) closeQuickView();
});
$("#qvSizes").addEventListener("click", (event) => {
    const button = event.target.closest("[data-size]");
    if (!button || !state.quickView) return;
    state.quickView.size = button.dataset.size;
    $$("#qvSizes .size-btn").forEach((b) => b.classList.toggle("active", b === button));
    $("#qvSizeHint").textContent = "";
});
$("#qvMinus").addEventListener("click", () => {
    if (!state.quickView) return;
    state.quickView.qty = Math.max(1, state.quickView.qty - 1);
    updateQvQty();
});
$("#qvPlus").addEventListener("click", () => {
    if (!state.quickView) return;
    const left = maxQtyFor(state.quickView.product._id) - quantityInCart(state.quickView.product._id);
    if (state.quickView.qty >= left) {
        toast(`Only ${Math.max(0, left)} more available`, "error");
        return;
    }
    state.quickView.qty += 1;
    updateQvQty();
});
$("#qvAdd").addEventListener("click", addFromQuickView);
$("#qvWish").addEventListener("click", () => {
    if (!state.quickView) return;
    toggleWish(state.quickView.product._id);
    updateQvWish();
    renderProducts();
});

// Success + info modals
$("#continueBtn").addEventListener("click", closeSuccess);
successModal.addEventListener("click", (event) => {
    if (event.target === successModal) closeSuccess();
});
$("#infoClose").addEventListener("click", closeInfo);
infoModal.addEventListener("click", (event) => {
    if (event.target === infoModal) closeInfo();
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeQuickView();
        closeInfo();
        closeSuccess();
        closeCart();
        closeMenu();
    }
});

$("#menuBtn").addEventListener("click", () => {
    const open = !$("#mainNav").classList.contains("open");
    $("#mainNav").classList.toggle("open", open);
    $("#menuBtn").classList.toggle("open", open);
    $("#menuBtn").setAttribute("aria-expanded", String(open));
});

// Newsletter (demo)
$("#newsletterForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("#newsletterEmail");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) {
        validateField(input, false);
        toast("Please enter a valid email address", "error");
        return;
    }
    input.classList.remove("invalid");
    input.value = "";
    toast("Thanks for subscribing! 🎉", "success");
});

// Header shadow + back-to-top button
const onScroll = () => {
    const y = window.scrollY;
    $("#siteHeader").classList.toggle("scrolled", y > 40);
    $("#toTop").classList.toggle("show", y > 700);
};
window.addEventListener("scroll", onScroll, { passive: true });
$("#toTop").addEventListener("click", () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" }));

window.addEventListener("hashchange", applyHash);

// Keep cart / wishlist in sync across browser tabs
window.addEventListener("storage", (event) => {
    if (event.key === CART_KEY) {
        state.cart = loadJSON(CART_KEY, []);
        renderCart();
    }
    if (event.key === WISH_KEY) {
        state.wishlist = loadJSON(WISH_KEY, []);
        renderWishCount();
        renderProducts();
    }
});

// ---------- Start ----------
$("#year").textContent = new Date().getFullYear();
localStorage.removeItem("fashionMallCart"); // old cart format from the previous version
setupReveal();
renderCart();
onScroll();
loadProducts().then(applyHash);
