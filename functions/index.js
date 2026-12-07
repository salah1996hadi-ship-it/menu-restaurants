const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

initializeApp();
const db = getFirestore();
const WA_TOKEN = defineSecret("WHATSAPP_ACCESS_TOKEN");
const WA_PHONE_NUMBER_ID = defineSecret("WHATSAPP_PHONE_NUMBER_ID");
const WA_TEMPLATE_NAME = defineSecret("WHATSAPP_TEMPLATE_NAME");
const WA_GRAPH_VERSION = "v21.0";

// Sends a pre-approved WhatsApp template to the restaurant owner.
// Meta requires opt-in and an approved template for business-initiated notifications.
exports.notifyRestaurantNewOrder = onDocumentCreated({
  document: "orders/{orderId}",
  region: "me-central2",
  secrets: [WA_TOKEN, WA_PHONE_NUMBER_ID, WA_TEMPLATE_NAME],
  retry: true
}, async (event) => {
  const order = event.data?.data();
  if (!order) return;
  const restaurantSnap = await db.collection("restaurants").doc(order.restaurantId).get();
  if (!restaurantSnap.exists) return;
  const restaurant = restaurantSnap.data();
  const to = normalizeIraqPhone(restaurant.notifyPhone || restaurant.phone);
  if (!to) {
    await event.data.ref.update({ notificationStatus: "no_recipient" });
    return;
  }

  const itemsText = (order.items || []).map(i => `${i.name} × ${i.qty}`).join("، ").slice(0, 900);
  const template = WA_TEMPLATE_NAME.value();
  const body = {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: {
      name: template,
      language: { code: "ar" },
      components: [{
        type: "body",
        parameters: [
          { type: "text", text: String(restaurant.name || "مطعمك").slice(0, 100) },
          { type: "text", text: String(order.customer?.name || "زبون").slice(0, 100) },
          { type: "text", text: String(order.customer?.phone || "-").slice(0, 40) },
          { type: "text", text: itemsText || "-" },
          { type: "text", text: String(order.total || 0) }
        ]
      }]
    }
  };

  try {
    const response = await fetch(`https://graph.facebook.com/${WA_GRAPH_VERSION}/${WA_PHONE_NUMBER_ID.value()}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${WA_TOKEN.value()}`, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(JSON.stringify(result));
    await event.data.ref.update({ notificationStatus: "sent", notificationSentAt: new Date() });
  } catch (error) {
    console.error("WhatsApp notification failed", error);
    await event.data.ref.update({ notificationStatus: "failed", notificationError: String(error.message).slice(0, 500) });
    throw error;
  }
});

function normalizeIraqPhone(value) {
  if (!value) return null;
  let n = String(value).replace(/[^\d]/g, "");
  if (n.startsWith("00")) n = n.slice(2);
  if (n.startsWith("0")) n = "964" + n.slice(1);
  if (n.startsWith("7") && n.length === 10) n = "964" + n;
  return n.length >= 11 && n.length <= 15 ? n : null;
}
