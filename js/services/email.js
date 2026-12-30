/**
 * EmailJS browser-side notification service.
 *
 * SECURITY NOTE:
 * EmailJS public keys are designed for frontend use, but browser-side mail
 * triggers do not provide the same abuse guarantees as a server-side mailer.
 * Configure allowed origins & rate limits inside the EmailJS dashboard.
 *
 * LIFECYCLE:
 * - Admin New Order Alert (`template_fvayvfv`) -> sent ONCE after a Pending
 *   order is successfully committed to Firestore. Failure never rolls back the order.
 * - Customer Order Confirmation (`template_wgrpxwf`) -> NEVER sent here!
 *   It must only be sent by the Admin Panel after manual UPI payment verification.
 */
import { EMAILJS_CONFIG } from "../config.js";
import { formatMoney } from "../utils.js";

const sentOrderAlerts = new Set();
let sdkPromise = null;

function loadEmailJSSdk() {
  if (window.emailjs) return Promise.resolve(window.emailjs);
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js";
    script.async = true;
    script.onload = () => {
      if (window.emailjs) {
        window.emailjs.init({ publicKey: EMAILJS_CONFIG.publicKey });
        resolve(window.emailjs);
      } else {
        reject(new Error("EmailJS SDK unavailable."));
      }
    };
    script.onerror = () => reject(new Error("Failed to load EmailJS SDK."));
    document.head.appendChild(script);
  });
  return sdkPromise;
}

export async function sendAdminNewOrderAlert(order) {
  const orderId = order?.orderId || order?.id;
  if (!orderId || sentOrderAlerts.has(orderId)) return { skipped: true };
  sentOrderAlerts.add(orderId);

  try {
    const emailjs = await loadEmailJSSdk();
    const now = new Date();
    const formattedDate = now.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    const addressText = order.address
      ? [
          order.address.recipientName,
          order.address.house,
          order.address.street,
          order.address.landmark,
          `${order.address.city}, ${order.address.state} - ${order.address.pin}`,
          order.address.country || "India",
        ]
          .filter(Boolean)
          .join(", ")
      : "";

    const itemsText = Array.isArray(order.items)
      ? order.items
          .map(
            (i) =>
              `${i.name}${i.variantName ? ` (${i.variantName})` : ""} x ${i.quantity ?? i.qty} - ${formatMoney(i.price)}`
          )
          .join("\n")
      : order.itemsSummary || "";

    // Includes standard naming aliases so verify exact variable names in your EmailJS template dashboard.
    const templateParams = {
      order_id: orderId,
      order_date: formattedDate,
      date: formattedDate,
      customer_name: order.customerName || "",
      customer_email: order.email || "",
      customer_mobile: order.mobile || "",
      address: addressText,
      items: itemsText,
      subtotal: formatMoney(order.subtotal),
      shipping_charge: formatMoney(order.shipping),
      shipping: formatMoney(order.shipping),
      total_amount: formatMoney(order.total),
      total: formatMoney(order.total),
      status: "Pending (Awaiting UPI Verification)",
      payment_status: "pending_verification",
    };

    await emailjs.send(
      EMAILJS_CONFIG.serviceId,
      EMAILJS_CONFIG.adminNewOrderTemplateId,
      templateParams
    );
    return { sent: true };
  } catch (err) {
    console.warn("[email.sendAdminNewOrderAlert] Non-blocking failure:", err);
    return { sent: false, error: err };
  }
}
