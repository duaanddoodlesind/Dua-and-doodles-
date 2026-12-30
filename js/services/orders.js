/**
 * Orders service:
 * - Re-fetches settings/public, products, and variants before committing an order.
 * - Creates order as status: "Pending", paymentStatus: "pending_verification".
 * - Stores immutable item snapshots under orders/{orderId}/items/{itemId}.
 * - Never marks payment as paid from the customer browser.
 */
import {
  db,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  serverTimestamp,
} from "../firebase.js";
import { state } from "../state.js";
import { loadSettings, loadPublishedProducts, getShippingCharge, getUpiId, getPayeeName } from "./store.js";
import { resolveCartLines, clearCart } from "./cart.js";
import { rawImageUrl, sanitizeWhatsAppNumber, formatMoney } from "../utils.js";

export function buildUpiUri({ upiId, payeeName, amount, orderId }) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: Number(amount).toFixed(2),
    cu: "INR",
    tn: `Order ${orderId}`,
  });
  return `upi://pay?${params.toString()}`;
}

export function buildWhatsAppOrderUrl({ orderId, customerName, email, mobile, items, total }) {
  const waNumber = sanitizeWhatsAppNumber(state.settings?.whatsappNumber || "");
  if (!waNumber) return "";

  const itemLines = items
    .map((item) => {
      const variantLabel = item.variantName ? ` (${item.variantName})` : "";
      return `• ${item.name}${variantLabel} × ${item.quantity ?? item.qty}`;
    })
    .join("\n");

  const message = [
    `Assalamu Alaikum! Here are my payment details for Dua and Doodles:`,
    ``,
    `Order ID: ${orderId}`,
    `Name: ${customerName}`,
    `Email: ${email}`,
    `Mobile: ${mobile}`,
    ``,
    `Items:`,
    itemLines,
    ``,
    `Total Payable: ${formatMoney(total)}`,
    ``,
    `I am attaching my UPI payment screenshot below for verification.`,
  ].join("\n");

  return `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
}

export async function createPendingOrder({ address }) {
  if (!state.user) throw new Error("Please sign in with Google to place an order.");
  if (!address) throw new Error("Please select or add a delivery address.");

  // Always re-fetch live trusted pricing & shipping from Firestore before order creation
  await Promise.all([loadSettings(true), loadPublishedProducts(true)]);
  const { lines, subtotal, shipping, total, removedNames } = await resolveCartLines({ forceRefresh: true });

  if (removedNames.length > 0 && lines.length === 0) {
    throw new Error("The items in your cart are no longer available.");
  }
  if (lines.length === 0) {
    throw new Error("Your cart is empty.");
  }

  const orderRef = doc(collection(db, "orders"));
  const orderId = orderRef.id;
  const email = state.user.email || "";
  const customerName = address.recipientName || state.profile?.fullName || state.user.displayName || "";
  const mobile = address.mobile || state.profile?.mobile || "";
  const upiId = getUpiId();
  const payeeName = getPayeeName();
  const trustedShipping = getShippingCharge();
  const trustedTotal = subtotal + trustedShipping;

  const orderPayload = {
    orderId,
    uid: state.user.uid,
    customerName,
    email,
    mobile,
    address: {
      recipientName: address.recipientName,
      mobile: address.mobile,
      house: address.house,
      street: address.street,
      landmark: address.landmark || "",
      city: address.city,
      state: address.state,
      pin: address.pin,
      country: address.country || "India",
    },
    subtotal,
    shipping: trustedShipping,
    shippingCharge: trustedShipping,
    total: trustedTotal,
    currency: "INR",
    status: "Pending",
    paymentStatus: "pending_verification",
    paymentMethod: "upi_manual",
    upiIdSnapshot: upiId,
    itemCount: lines.reduce((n, l) => n + l.qty, 0),
    itemsSummary: lines.map((l) => `${l.name}${l.variantName ? ` (${l.variantName})` : ""} x ${l.qty}`).join(", "),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(orderRef, orderPayload);

  const snapshotItems = lines.map((l) => ({
    productId: l.productId,
    variantId: l.variantId || null,
    name: l.name,
    variantName: l.variantName || null,
    price: l.price,
    quantity: l.qty,
    lineTotal: l.price * l.qty,
    imageUrl: rawImageUrl(l.image, ""),
    createdAt: serverTimestamp(),
  }));

  lines.forEach((l, idx) => {
    batch.set(doc(orderRef, "items", l.key), snapshotItems[idx]);
  });

  await batch.commit();
  await clearCart().catch((err) => console.warn("[clearCart after order]", err));

  const upiUri = buildUpiUri({ upiId, payeeName, amount: trustedTotal, orderId });
  const whatsappUrl = buildWhatsAppOrderUrl({
    orderId,
    customerName,
    email,
    mobile,
    items: snapshotItems,
    total: trustedTotal,
  });

  return {
    orderId,
    order: { id: orderId, ...orderPayload, items: snapshotItems },
    upiId,
    payeeName,
    upiUri,
    whatsappUrl,
  };
}

export async function fetchCustomerOrders(uid) {
  if (!uid) return [];
  const q = query(collection(db, "orders"), where("uid", "==", uid));
  const snap = await getDocs(q);
  const orders = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  return orders;
}

export async function fetchOrderWithItems(orderId, uid) {
  if (!orderId || !uid) return null;
  const orderRef = doc(db, "orders", orderId);
  const snap = await getDoc(orderRef);
  if (!snap.exists()) return null;
  const data = { id: snap.id, ...snap.data() };
  if (data.uid !== uid) return null;

  const itemsSnap = await getDocs(collection(orderRef, "items"));
  data.items = itemsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  return data;
}
