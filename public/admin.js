/* =========================================================
   Fashion Mall - Admin dashboard
   ========================================================= */

const API = window.API_BASE || "";
const STATUSES = ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"];
const PAYMENT_LABELS = { COD: "Cash on Delivery", EasyPaisa: "EasyPaisa", JazzCash: "JazzCash" };
const CATEGORIES = ["Men", "Women", "Kids"];
const REFRESH_MS = 30000;
const DAY = 24 * 60 * 60 * 1000;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const ordersContainer = $("#orders-container");
const confirmModal = $("#confirmModal");
const tip = $("#chartTip");

let orders = [];
let products = [];
let knownIds = null;      // ids from last load, to highlight new orders
let pendingDeleteId = null;
let refreshTimer = null;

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
    return "Rs. " + Math.round(Number(amount || 0)).toLocaleString("en-PK");
}

function shortPrice(amount) {
    const n = Number(amount || 0);
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k";
    return String(Math.round(n));
}

function formatDate(value) {
    return new Date(value).toLocaleString("en-PK", {
        day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit"
    });
}

function dayKey(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function startOfDay(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const statusOf = (o) => o.status || "Pending";
const paymentOf = (o) => o.paymentMethod || "COD";
const isActive = (o) => statusOf(o) !== "Cancelled";

function toast(message, type = "") {
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.textContent = message;
    $("#toastWrap").appendChild(el);

    setTimeout(() => {
        el.classList.add("hide");
        el.addEventListener("animationend", () => el.remove(), { once: true });
    }, 2800);
}

function goToLogin() {
    window.location.replace("login.html");
}

// Small fetch wrapper: sends the cookie, parses JSON safely, handles 401
async function api(path, options = {}) {
    const response = await fetch(API + path, {
        credentials: "include",
        cache: "no-store",
        ...options,
        headers: { "Content-Type": "application/json", ...(options.headers || {}) }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        goToLogin();
        throw new Error("Session expired");
    }

    if (!response.ok) {
        throw new Error(data.message || "Request failed (" + response.status + ")");
    }

    return data;
}

// ---------- Session ----------
async function checkAdminSession() {
    try {
        const response = await fetch(API + "/api/admin/check", { credentials: "include", cache: "no-store" });
        if (!response.ok) {
            goToLogin();
            return false;
        }
        return true;
    } catch (error) {
        console.error("Session error:", error);
        goToLogin();
        return false;
    }
}

// ---------- Data ----------
async function loadAll({ silent = false } = {}) {
    const refreshBtn = $("#refreshBtn");
    refreshBtn.classList.add("spinning");

    if (!silent && orders.length === 0) {
        ordersContainer.innerHTML = Array.from({ length: 3 }, () => `<div class="order-card skeleton"></div>`).join("");
    }

    try {
        const [orderData, productData] = await Promise.all([
            api("/api/orders"),
            api("/api/products").catch(() => products)
        ]);

        const newOrders = Array.isArray(orderData) ? orderData : [];
        const fresh = knownIds ? newOrders.filter((o) => !knownIds.has(o._id)) : [];

        knownIds = new Set(newOrders.map((o) => o._id));
        orders = newOrders;
        products = Array.isArray(productData) ? productData : [];

        if (fresh.length > 0) {
            toast(`🛍️ ${fresh.length} new order${fresh.length > 1 ? "s" : ""} received!`, "success");
        }

        renderDashboard();
        renderOrders(new Set(fresh.map((o) => o._id)));
        renderInventory();

        $("#lastUpdated").textContent = "Last updated " + new Date().toLocaleTimeString("en-PK") + " • auto-refresh every 30s";

    } catch (error) {
        if (error.message === "Session expired") return;
        console.error("Load error:", error);

        if (!silent) {
            ordersContainer.innerHTML = `
                <div class="empty">
                    <span>⚠️</span>
                    <p>Could not load data. Check that the server is running.</p>
                </div>`;
        }
    } finally {
        setTimeout(() => refreshBtn.classList.remove("spinning"), 400);
    }
}

// Orders inside the selected time range
function ordersInRange() {
    const value = $("#rangeSelect").value;
    if (value === "all") return orders;
    const from = startOfDay(Date.now() - (Number(value) - 1) * DAY).getTime();
    return orders.filter((o) => new Date(o.createdAt).getTime() >= from);
}

// ---------- KPIs ----------
function renderDashboard() {
    const ranged = ordersInRange();
    const active = ranged.filter(isActive);
    const revenue = active.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    const today = dayKey(Date.now());
    const todayOrders = orders.filter((o) => dayKey(o.createdAt) === today);
    const rangeLabel = $("#rangeSelect").selectedOptions[0].textContent.toLowerCase();

    animateNumber($("#total-sales"), revenue, true);
    animateNumber($("#total-orders"), ranged.length);
    animateNumber($("#avg-order"), active.length ? revenue / active.length : 0, true);
    animateNumber($("#pending-orders"), orders.filter((o) => statusOf(o) === "Pending").length);
    animateNumber($("#today-orders"), todayOrders.length);

    $("#salesNote").textContent = rangeLabel + ", excl. cancelled";
    $("#ordersNote").textContent = rangeLabel;
    $("#todaySales").textContent = formatPrice(todayOrders.filter(isActive).reduce((s, o) => s + Number(o.totalAmount || 0), 0)) + " sales";

    renderSalesChart(ranged);
    renderBreakdowns(ranged);
}

function animateNumber(el, target, isMoney = false) {
    const start = Number(el.dataset.value || 0);
    const startTime = performance.now();
    const duration = 700;
    el.dataset.value = target;

    function step(now) {
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        const value = start + (target - start) * eased;
        el.textContent = isMoney ? formatPrice(value) : Math.round(value);
        if (progress < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
}

// ---------- Charts ----------
function showTip(html, x, y) {
    tip.innerHTML = html;
    tip.classList.add("show");
    const rect = tip.getBoundingClientRect();
    const left = Math.min(window.innerWidth - rect.width - 8, Math.max(8, x - rect.width / 2));
    const top = y - rect.height - 12 < 8 ? y + 16 : y - rect.height - 12;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
}

function hideTip() {
    tip.classList.remove("show");
}

// Rounded top corners only (data end), square at the baseline
function barPath(x, y, w, h, r) {
    if (h <= 0) return "";
    const rr = Math.min(r, w / 2, h);
    return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

function niceMax(value) {
    if (value <= 0) return 1000;
    const pow = Math.pow(10, Math.floor(Math.log10(value)));
    const n = value / pow;
    const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return step * pow;
}

function dailySeries(ranged) {
    const value = $("#rangeSelect").value;
    let days = Number(value);

    if (value === "all") {
        const first = orders.length ? Math.min(...orders.map((o) => new Date(o.createdAt).getTime())) : Date.now();
        days = Math.min(90, Math.max(7, Math.round((startOfDay(Date.now()) - startOfDay(first)) / DAY) + 1));
    }

    const series = [];
    for (let i = days - 1; i >= 0; i--) {
        const date = startOfDay(Date.now() - i * DAY);
        series.push({ key: dayKey(date), date, sales: 0, orders: 0 });
    }

    const byKey = new Map(series.map((d) => [d.key, d]));

    ranged.filter(isActive).forEach((o) => {
        const d = byKey.get(dayKey(o.createdAt));
        if (d) {
            d.sales += Number(o.totalAmount || 0);
            d.orders += 1;
        }
    });

    return series;
}

function renderSalesChart(ranged) {
    const series = dailySeries(ranged);
    const container = $("#salesChart");
    const width = Math.max(320, container.clientWidth || 800);
    const height = 260;
    const pad = { top: 16, right: 8, bottom: 28, left: 52 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const max = niceMax(Math.max(...series.map((d) => d.sales)));
    const slot = plotW / series.length;
    const barW = Math.max(2, Math.min(24, slot * 0.62));
    const labelEvery = Math.ceil(series.length / Math.max(4, Math.floor(plotW / 70)));
    const total = series.reduce((s, d) => s + d.sales, 0);

    $("#salesChartNote").textContent = `Daily revenue • ${formatPrice(total)} over ${series.length} days`;

    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);

    let svg = `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img"
                    aria-label="Bar chart of daily sales for the last ${series.length} days, total ${formatPrice(total)}">`;

    ticks.forEach((t) => {
        const y = pad.top + plotH - (t / max) * plotH;
        svg += `<line x1="${pad.left}" x2="${width - pad.right}" y1="${y}" y2="${y}" class="grid ${t === 0 ? "base" : ""}"/>`;
        svg += `<text x="${pad.left - 8}" y="${y + 4}" class="axis" text-anchor="end">${t === 0 ? "0" : shortPrice(t)}</text>`;
    });

    series.forEach((d, i) => {
        const cx = pad.left + slot * i + slot / 2;
        const h = (d.sales / max) * plotH;
        const y = pad.top + plotH - h;

        if (d.sales > 0) {
            svg += `<path d="${barPath(cx - barW / 2, y, barW, h, 4)}" class="bar" style="animation-delay:${i * 18}ms"/>`;
        }

        if (i % labelEvery === 0 || i === series.length - 1) {
            const label = d.date.toLocaleDateString("en-PK", { day: "numeric", month: "short" });
            svg += `<text x="${cx}" y="${height - 8}" class="axis" text-anchor="middle">${label}</text>`;
        }

        // Hit target: the whole column, bigger than the bar
        svg += `<rect x="${pad.left + slot * i}" y="${pad.top}" width="${slot}" height="${plotH}" class="hit" data-i="${i}"/>`;
    });

    svg += `<line class="hover-line" x1="0" x2="0" y1="${pad.top}" y2="${pad.top + plotH}" style="display:none"/></svg>`;
    container.innerHTML = svg;

    const hoverLine = container.querySelector(".hover-line");

    container.querySelectorAll(".hit").forEach((rect) => {
        rect.addEventListener("mousemove", (event) => {
            const d = series[Number(rect.dataset.i)];
            const x = Number(rect.getAttribute("x")) + slot / 2;
            hoverLine.setAttribute("x1", x);
            hoverLine.setAttribute("x2", x);
            hoverLine.style.display = "";
            showTip(`<strong>${d.date.toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" })}</strong>
                     <span>${formatPrice(d.sales)}</span><small>${d.orders} order${d.orders === 1 ? "" : "s"}</small>`,
                event.clientX, event.clientY);
        });
        rect.addEventListener("mouseleave", () => {
            hoverLine.style.display = "none";
            hideTip();
        });
    });

    // Table view (accessible alternative to the chart)
    $("#salesTable").innerHTML = `
        <table class="data-table">
            <thead><tr><th>Date</th><th>Orders</th><th>Sales</th></tr></thead>
            <tbody>${series.slice().reverse().map((d) => `
                <tr><td>${d.date.toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" })}</td>
                    <td>${d.orders}</td><td>${formatPrice(d.sales)}</td></tr>`).join("")}</tbody>
        </table>`;
}

// Horizontal bars: label, bar, value (single colour; the label carries identity)
function renderHBars(el, rows, formatValue) {
    const max = Math.max(1, ...rows.map((r) => r.value));
    const total = rows.reduce((s, r) => s + r.value, 0);

    if (total === 0) {
        el.innerHTML = `<p class="muted chart-empty">No data in this period</p>`;
        return;
    }

    el.innerHTML = rows.map((r) => `
        <div class="hbar" data-tip="${escapeHtml(r.tip || "")}">
            <span class="hbar-label">${escapeHtml(r.label)}</span>
            <span class="hbar-track"><span class="hbar-fill" style="--w:${(r.value / max) * 100}%"></span></span>
            <span class="hbar-value">${formatValue(r.value)}<small>${Math.round((r.value / total) * 100)}%</small></span>
        </div>
    `).join("");

    el.querySelectorAll(".hbar").forEach((row) => {
        row.addEventListener("mousemove", (e) => row.dataset.tip && showTip(row.dataset.tip, e.clientX, e.clientY));
        row.addEventListener("mouseleave", hideTip);
    });
}

function renderBreakdowns(ranged) {
    const active = ranged.filter(isActive);
    const productCategory = new Map(products.map((p) => [String(p._id), p.category]));

    // Sales by category
    const byCategory = new Map(CATEGORIES.map((c) => [c, 0]));
    const itemsByCategory = new Map(CATEGORIES.map((c) => [c, 0]));
    active.forEach((o) => (o.items || []).forEach((item) => {
        const category = item.category || productCategory.get(String(item.productId)) || "Other";
        byCategory.set(category, (byCategory.get(category) || 0) + item.price * item.quantity);
        itemsByCategory.set(category, (itemsByCategory.get(category) || 0) + item.quantity);
    }));

    renderHBars($("#categoryChart"), [...byCategory].map(([label, value]) => ({
        label, value,
        tip: `<strong>${label}</strong><span>${formatPrice(value)}</span><small>${itemsByCategory.get(label) || 0} items sold</small>`
    })), formatPrice);

    // Payment methods
    const byPayment = new Map(Object.keys(PAYMENT_LABELS).map((k) => [k, { count: 0, sales: 0 }]));
    active.forEach((o) => {
        const entry = byPayment.get(paymentOf(o)) || { count: 0, sales: 0 };
        entry.count += 1;
        entry.sales += Number(o.totalAmount || 0);
        byPayment.set(paymentOf(o), entry);
    });

    renderHBars($("#paymentChart"), [...byPayment].map(([key, v]) => ({
        label: PAYMENT_LABELS[key] || key,
        value: v.count,
        tip: `<strong>${PAYMENT_LABELS[key] || key}</strong><span>${plural(v.count, "order")}</span><small>${formatPrice(v.sales)}</small>`
    })), (v) => plural(v, "order"));

    // Orders by status (all orders in range, including cancelled)
    renderHBars($("#statusChart"), STATUSES.map((s) => {
        const count = ranged.filter((o) => statusOf(o) === s).length;
        return { label: s, value: count, tip: `<strong>${s}</strong><span>${plural(count, "order")}</span>` };
    }), (v) => String(v));

    // Top products
    const sold = new Map();
    active.forEach((o) => (o.items || []).forEach((item) => {
        const entry = sold.get(item.name) || { qty: 0, sales: 0, image: item.image };
        entry.qty += item.quantity;
        entry.sales += item.price * item.quantity;
        sold.set(item.name, entry);
    }));

    const top = [...sold].sort((a, b) => b[1].qty - a[1].qty || b[1].sales - a[1].sales).slice(0, 5);

    $("#topProducts").innerHTML = top.length
        ? top.map(([name, v]) => `
            <li>
                ${v.image ? `<img src="${escapeHtml(String(v.image).replace(/w=\d+/, "w=120"))}" alt="">` : `<span class="img-ph"></span>`}
                <span class="top-name">${escapeHtml(name)}<small>${v.qty} sold</small></span>
                <strong>${formatPrice(v.sales)}</strong>
            </li>`).join("")
        : `<p class="muted chart-empty">No sales in this period</p>`;
}

// ---------- Orders list ----------
function getVisibleOrders() {
    const search = $("#orderSearch").value.trim().toLowerCase();
    const status = $("#statusFilter").value;
    const payment = $("#paymentFilter").value;

    return orders.filter((order) => {
        if (status !== "All" && statusOf(order) !== status) return false;
        if (payment !== "All" && paymentOf(order) !== payment) return false;
        if (!search) return true;

        return [order.customerName, order.customerAddress, order.customerPhone, order.orderNumber, order.transactionId]
            .some((field) => String(field || "").toLowerCase().includes(search));
    });
}

function paymentBadge(order) {
    const method = paymentOf(order);
    const paid = order.paymentStatus || (method === "COD" ? "Unpaid" : "Paid");
    return `
        <span class="pay-tag ${method.toLowerCase()}">${escapeHtml(PAYMENT_LABELS[method] || method)}</span>
        <span class="paid-tag ${paid.toLowerCase()}">${escapeHtml(paid)}</span>`;
}

function renderOrders(freshIds = new Set()) {
    const list = getVisibleOrders();
    $("#ordersCount").textContent = list.length;

    if (orders.length === 0) {
        ordersContainer.innerHTML = `<div class="empty"><span>📭</span><p>No orders yet.</p></div>`;
        return;
    }

    if (list.length === 0) {
        ordersContainer.innerHTML = `<div class="empty"><span>🔍</span><p>No orders match your filters.</p></div>`;
        return;
    }

    ordersContainer.innerHTML = list.map((order, index) => {
        const id = escapeHtml(order._id);
        const status = statusOf(order);
        const number = order.orderNumber || "#" + String(order._id).slice(-6).toUpperCase();
        const items = Array.isArray(order.items) ? order.items : [];

        return `
            <article class="order-card ${freshIds.has(order._id) ? "fresh" : ""}"
                     data-id="${id}" style="animation-delay:${Math.min(index, 10) * 40}ms">
                <div class="order-head">
                    <div>
                        <span class="order-number">${escapeHtml(number)}</span>
                        <h3>${escapeHtml(order.customerName)}</h3>
                        <p class="muted">${escapeHtml(formatDate(order.createdAt))}</p>
                    </div>

                    <select class="status-select status-${status.toLowerCase()}" data-status="${id}" aria-label="Order status">
                        ${STATUSES.map((s) => `<option ${s === status ? "selected" : ""}>${s}</option>`).join("")}
                    </select>
                </div>

                <div class="order-body">
                    <div class="customer">
                        <p><span>📍</span>${escapeHtml(order.customerAddress)}</p>
                        ${order.customerPhone ? `<p><span>📞</span><a href="tel:${escapeHtml(order.customerPhone)}">${escapeHtml(order.customerPhone)}</a></p>` : ""}
                        <p class="pay-line"><span>💳</span>${paymentBadge(order)}</p>
                        ${order.transactionId ? `<p class="muted tid">TID: ${escapeHtml(order.transactionId)}${order.paymentAccount ? ` • ${escapeHtml(order.paymentAccount)}` : ""}</p>` : ""}
                    </div>

                    <ul class="items">
                        ${items.map((item) => `
                            <li>
                                <span>${escapeHtml(item.name)}${item.size ? ` <b class="size-tag">${escapeHtml(item.size)}</b>` : ""} <em>× ${Number(item.quantity) || 0}</em></span>
                                <span>${formatPrice(Number(item.price) * Number(item.quantity))}</span>
                            </li>
                        `).join("")}
                    </ul>
                </div>

                <div class="order-foot">
                    <strong>Total: ${formatPrice(order.totalAmount)}</strong>
                    <button class="btn btn-danger-ghost" type="button" data-delete="${id}">Delete</button>
                </div>
            </article>
        `;
    }).join("");
}

async function updateStatus(id, status, select) {
    const order = orders.find((o) => o._id === id);
    const previous = order ? statusOf(order) : "Pending";

    select.disabled = true;

    try {
        const result = await api(`/api/orders/${encodeURIComponent(id)}/status`, {
            method: "PATCH",
            body: JSON.stringify({ status })
        });

        if (order && result.order) Object.assign(order, result.order);

        renderDashboard();
        renderOrders();
        await refreshProducts();
        toast(`Order marked as ${status}${status === "Cancelled" ? " — items returned to stock" : ""}`, "success");

    } catch (error) {
        select.value = previous;
        toast("Update failed: " + error.message, "error");
    } finally {
        select.disabled = false;
    }
}

async function refreshProducts() {
    try {
        products = await api("/api/products");
        renderInventory();
    } catch {
        // ignore
    }
}

function askDelete(id) {
    const order = orders.find((o) => o._id === id);
    pendingDeleteId = id;

    $("#confirmText").textContent = order
        ? `Order from ${order.customerName} (${formatPrice(order.totalAmount)}) will be permanently deleted.`
        : "This cannot be undone.";

    confirmModal.classList.add("show");
    confirmModal.setAttribute("aria-hidden", "false");
    $("#cancelDelete").focus();
}

function closeConfirm() {
    pendingDeleteId = null;
    confirmModal.classList.remove("show");
    confirmModal.setAttribute("aria-hidden", "true");
}

async function deleteOrder() {
    const id = pendingDeleteId;
    if (!id) return;

    const button = $("#confirmDelete");
    button.disabled = true;

    try {
        await api(`/api/orders/${encodeURIComponent(id)}`, { method: "DELETE" });
        closeConfirm();

        const card = ordersContainer.querySelector(`[data-id="${CSS.escape(id)}"]`);

        const finish = () => {
            orders = orders.filter((o) => o._id !== id);
            if (knownIds) knownIds.delete(id);
            renderDashboard();
            renderOrders();
        };

        if (card) {
            card.classList.add("removing");
            card.addEventListener("animationend", finish, { once: true });
        } else {
            finish();
        }

        refreshProducts();
        toast("Order deleted", "success");

    } catch (error) {
        toast("Delete failed: " + error.message, "error");
    } finally {
        button.disabled = false;
    }
}

// ---------- Inventory ----------
function renderInventory() {
    const filter = $("#inventoryFilter").value;
    const low = products.filter((p) => Number(p.stock) <= 5);

    $("#inventoryNote").textContent = `${products.length} products • ${low.length} low on stock • ${products.reduce((s, p) => s + Number(p.stock || 0), 0)} units total`;

    let list = products;
    if (filter === "low") list = low;
    else if (filter !== "all") list = products.filter((p) => p.category === filter);

    list = [...list].sort((a, b) => a.stock - b.stock);

    $("#inventoryTable").innerHTML = list.length
        ? `<thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th></tr></thead>
           <tbody>${list.map((p) => {
               const stock = Number(p.stock);
               const level = stock <= 0 ? "out" : stock <= 5 ? "low" : "ok";
               const label = stock <= 0 ? "Out of stock" : stock <= 5 ? "Low" : "In stock";
               return `<tr>
                   <td><span class="prod-cell"><img src="${escapeHtml(String(p.image).replace(/w=\d+/, "w=100"))}" alt="">${escapeHtml(p.name)}</span></td>
                   <td>${escapeHtml(p.category)}</td>
                   <td>${formatPrice(p.price)}</td>
                   <td><span class="stock-tag ${level}">${stock} • ${label}</span></td>
               </tr>`;
           }).join("")}</tbody>`
        : `<tbody><tr><td class="muted">${filter === "low" ? "🎉 No products are low on stock." : "No products."}</td></tr></tbody>`;
}

// ---------- Export ----------
function exportCsv() {
    const list = getVisibleOrders();
    if (!list.length) {
        toast("No orders to export", "error");
        return;
    }

    const rows = [["Order #", "Date", "Customer", "Phone", "Address", "Items", "Total", "Payment", "Payment Status", "Status"]];
    list.forEach((o) => rows.push([
        o.orderNumber || o._id,
        new Date(o.createdAt).toISOString(),
        o.customerName,
        o.customerPhone || "",
        o.customerAddress,
        (o.items || []).map((i) => `${i.name}${i.size ? ` (${i.size})` : ""} x${i.quantity}`).join("; "),
        o.totalAmount,
        PAYMENT_LABELS[paymentOf(o)] || paymentOf(o),
        o.paymentStatus || "",
        statusOf(o)
    ]));

    const csv = rows.map((r) => r.map((v) => {
        let s = String(v ?? "");
        if (/^[=+\-@]/.test(s)) s = "'" + s; // avoid spreadsheet formula injection
        return `"${s.replace(/"/g, '""')}"`;
    }).join(",")).join("\r\n");

    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `fashion-mall-orders-${dayKey(Date.now())}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    toast(`Exported ${list.length} orders`, "success");
}

async function logout() {
    try {
        await fetch(API + "/api/admin/logout", { method: "POST", credentials: "include" });
    } catch (error) {
        console.error("Logout error:", error);
    }
    clearInterval(refreshTimer);
    goToLogin();
}

// ---------- Events ----------
ordersContainer.addEventListener("change", (event) => {
    const select = event.target.closest("[data-status]");
    if (select) updateStatus(select.dataset.status, select.value, select);
});

ordersContainer.addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete]");
    if (button) askDelete(button.dataset.delete);
});

$("#orderSearch").addEventListener("input", () => renderOrders());
$("#statusFilter").addEventListener("change", () => renderOrders());
$("#paymentFilter").addEventListener("change", () => renderOrders());
$("#rangeSelect").addEventListener("change", renderDashboard);
$("#inventoryFilter").addEventListener("change", renderInventory);
$("#exportBtn").addEventListener("click", exportCsv);

$("#toggleTable").addEventListener("click", () => {
    const showTable = $("#salesTable").classList.contains("hidden");
    $("#salesTable").classList.toggle("hidden", !showTable);
    $("#salesChart").classList.toggle("hidden", showTable);
    $("#toggleTable").textContent = showTable ? "Show chart" : "Show table";
    $("#toggleTable").setAttribute("aria-pressed", String(showTable));
});

$("#refreshBtn").addEventListener("click", () => loadAll());
$("#logoutBtn").addEventListener("click", logout);
$("#cancelDelete").addEventListener("click", closeConfirm);
$("#confirmDelete").addEventListener("click", deleteOrder);

confirmModal.addEventListener("click", (event) => {
    if (event.target === confirmModal) closeConfirm();
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeConfirm();
        hideTip();
    }
});

// Highlight the section in the header nav while scrolling
const sections = ["overview", "analytics", "orders", "inventory"].map((id) => document.getElementById(id));
window.addEventListener("scroll", () => {
    let current = "overview";
    sections.forEach((s) => {
        if (s.getBoundingClientRect().top < 140) current = s.id;
    });
    $$(".admin-nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + current));
}, { passive: true });

let resizeTimer;
window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => orders.length && renderSalesChart(ordersInRange()), 150);
});

// ---------- Start ----------
(function greet() {
    const h = new Date().getHours();
    $("#greeting").textContent = h < 12 ? "Good morning 👋" : h < 17 ? "Good afternoon 👋" : "Good evening 👋";
})();

checkAdminSession().then((isLoggedIn) => {
    if (!isLoggedIn) return;

    $("#pageLoader").classList.add("done");
    loadAll();

    refreshTimer = setInterval(() => {
        if (!document.hidden) loadAll({ silent: true });
    }, REFRESH_MS);
});
