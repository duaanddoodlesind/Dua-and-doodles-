/**
 * Renders an order-specific local UPI QR payment panel.
 * IMPORTANT: Never automatically marks payment as paid upon QR generation or WhatsApp click.
 */
import { renderQRCodeCanvas } from "../vendor/qrcode.js";
import { esc, formatMoney, showToast } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";

export function renderUpiPaymentPanel(container, { orderId, upiId, payeeName, amount, upiUri, whatsappUrl }) {
  container.innerHTML = `
    <div class="panel upi-panel">
      <span class="status-badge status-badge--pending">Pending Payment Verification</span>
      <div>
        <h2 style="font-size:var(--text-2xl)">Pay ${formatMoney(amount)}</h2>
        <p style="font-size:var(--text-sm);color:var(--ink-muted);margin-top:4px">
          Scan using any UPI app (Google Pay, PhonePe, Paytm, BHIM)
        </p>
      </div>

      <div class="upi-qr-frame" id="local-qr-container"></div>

      <div class="upi-id-pill">
        <span>${esc(upiId)}</span>
        <button type="button" class="btn btn-ghost btn-sm" id="copy-upi-btn" aria-label="Copy UPI ID" style="min-height:28px;padding:2px 8px">
          ${UI_ICONS.copy}<span>Copy</span>
        </button>
      </div>

      <div class="upi-meta-grid">
        <div class="upi-meta-cell">
          <div class="label">Order Reference</div>
          <div class="value">${esc(orderId)}</div>
        </div>
        <div class="upi-meta-cell">
          <div class="label">Payee</div>
          <div class="value">${esc(payeeName)}</div>
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;width:100%">
        <a class="btn btn-secondary btn-sm" href="${esc(upiUri)}">Open UPI app</a>
        <button type="button" class="btn btn-secondary btn-sm" id="download-qr-btn">
          ${UI_ICONS.download}<span>Download QR</span>
        </button>
      </div>

      <div class="notice notice--warn" style="text-align:left;width:100%">
        ${UI_ICONS.info}
        <div>
          <strong>Payment verification note:</strong> Generating this QR does not mark your order as paid. After paying, click <strong>Continue to WhatsApp</strong> below and manually attach your payment screenshot in the chat. Your order remains <strong>Pending Verification</strong> until we verify the payment.
        </div>
      </div>

      ${
        whatsappUrl
          ? `<a class="btn btn-primary btn-block" href="${esc(whatsappUrl)}" target="_blank" rel="noopener">Continue to WhatsApp &amp; send screenshot</a>`
          : `<div class="notice" style="width:100%">WhatsApp number is not yet configured in store settings. Please keep your Order ID <strong>${esc(orderId)}</strong> and share your payment screenshot with the store.</div>`
      }

      <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:4px">
        <a class="section-link" href="order-details.html?id=${encodeURIComponent(orderId)}">View order details</a>
        <a class="section-link" href="orders.html">Go to My Orders</a>
      </div>
    </div>
  `;

  let canvas = null;
  try {
    canvas = renderQRCodeCanvas(container.querySelector("#local-qr-container"), upiUri, {
      size: 220,
      margin: 4,
    });
  } catch (err) {
    console.error("[qr render error]", err);
    container.querySelector("#local-qr-container").innerHTML =
      `<p class="field-error" style="padding:16px">Could not render QR code. Please copy the UPI ID above to pay.</p>`;
  }

  container.querySelector("#copy-upi-btn")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      showToast("UPI ID copied");
    } catch {
      showToast(`UPI ID: ${upiId}`);
    }
  });

  container.querySelector("#download-qr-btn")?.addEventListener("click", () => {
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `dua-and-doodles-upi-${orderId}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  });
}
