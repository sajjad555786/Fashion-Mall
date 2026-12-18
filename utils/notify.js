// WhatsApp alert to the shop owner when a new order arrives.
//
// Uses the free CallMeBot service (good for a university project).
// It is OFF until you add these two lines to .env (and to Vercel env vars):
//
//   WHATSAPP_PHONE=+923001234567
//   WHATSAPP_APIKEY=123456
//
// Setup: save the CallMeBot number from https://www.callmebot.com/blog/free-api-whatsapp-messages/
// in your phone, send it "I allow callmebot to send me messages", and it replies with your API key.

const TIMEOUT_MS = 5000;

function formatOrder(order) {
    const lines = order.items
        .map((i) => `• ${i.name}${i.size ? ` (${i.size})` : ""} x${i.quantity} = Rs. ${(i.price * i.quantity).toLocaleString("en-PK")}`)
        .join("\n");

    return [
        `🛍️ New order ${order.orderNumber}`,
        `Customer: ${order.customerName}`,
        `Phone: ${order.customerPhone || "-"}`,
        `Address: ${order.customerAddress}`,
        "",
        lines,
        "",
        `Total: Rs. ${Number(order.totalAmount).toLocaleString("en-PK")}`,
        `Payment: ${order.paymentMethod} (${order.paymentStatus})`
    ].join("\n");
}

async function notifyNewOrder(order) {
    const phone = process.env.WHATSAPP_PHONE;
    const apiKey = process.env.WHATSAPP_APIKEY;

    if (!phone || !apiKey) {
        return; // not configured - do nothing
    }

    const url = "https://api.callmebot.com/whatsapp.php?" + new URLSearchParams({
        phone,
        text: formatOrder(order),
        apikey: apiKey
    });

    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });

        if (!response.ok) {
            console.error("WhatsApp alert failed with status", response.status);
        }
    } catch (error) {
        // Never let a WhatsApp problem break the customer's order
        console.error("WhatsApp alert error:", error.message);
    }
}

module.exports = { notifyNewOrder, formatOrder };
