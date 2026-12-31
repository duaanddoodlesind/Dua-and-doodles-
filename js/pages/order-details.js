/**
 * Order Details & Eligible Delivered Product Reviews controller.
 * - Shows immutable order item snapshots.
 * - Separates order status (Pending -> Confirmed -> Shipped -> Delivered) from payment status.
 * - Shows UPI QR again if order is still Pending / pending_verification.
 * - Allows review submission ONLY when order status is "Delivered".
 * - Enforces optional photos rule: if photos are added, require at least 2.
 */
import { ORDER_STATUS_FLOW, IMAGE_LIMITS } from "../config.js";
import { state, subscribeState } from "../state.js";
import {
  esc,
  formatDate,
  formatMoney,
  getParam,
  statusBadgeClass,
  formatPaymentStatus,
  optimizeImageUrl,
  showToast,
} from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell, openLoginModal } from "../components/shell.js";
import { renderUpiPaymentPanel } from "../components/qr-panel.js";
import { fetchOrderWithItems, buildUpiUri, buildWhatsAppOrderUrl } from "../services/orders.js";
import { getUpiId, getPayeeName } from "../services/store.js";
import { loadCustomerReviews, submitReview } from "../services/reviews.js";
import { uploadImageToCloudinary, validateImageFile } from "../services/cloudinary.js";

async function initOrderDetails() {
  const root = document.getElementById("order-details-root");
  const orderId = getParam("id");

  await bootShell();

  const render = async () => {
    if (!state.user) {
      root.innerHTML = `<div class="empty-state" style="max-width:520px;margin-inline:auto">
        <div class="empty-state-icon">${UI_ICONS.user}</div>
        <h2>Sign in to view this order</h2>
        <button type="button" class="btn btn-primary" id="od-signin-btn">Sign in with Google</button>
      </div>`;
      root.querySelector("#od-signin-btn").onclick = () => openLoginModal();
      return;
    }

    if (!orderId) {
      root.innerHTML = `<div class="empty-state"><h2>Order not found</h2><a href="orders.html" class="btn btn-primary btn-sm">Back to Orders</a></div>`;
      return;
    }

    root.innerHTML = `<div class="panel" style="text-align:center;padding:32px">Loading order details…</div>`;

    const [order, myReviews] = await Promise.all([
      fetchOrderWithItems(orderId, state.user.uid),
      loadCustomerReviews(state.user.uid).catch(() => []),
    ]);

    if (!order) {
      root.innerHTML = `<div class="empty-state"><h2>Order not found</h2><p>This order does not exist or belongs to another account.</p><a href="orders.html" class="btn btn-primary btn-sm">My Orders</a></div>`;
      return;
    }

    document.title = `Order #${order.id} — Dua and Doodles`;
    const status = String(order.status || "Pending");
    const statusLower = status.toLowerCase();
    const isCancelled = statusLower.includes("cancel") || statusLower.includes("reject");
    const isDelivered = statusLower === "delivered";
    const isPendingPay =
      String(order.paymentStatus || "").toLowerCase() === "pending_verification" && !isCancelled;

    const currentIdx = ORDER_STATUS_FLOW.findIndex((s) => s.toLowerCase() === statusLower);
    const progressHtml = !isCancelled
      ? `<div class="progress-steps">${ORDER_STATUS_FLOW.map((step, i) => {
          const isDone = currentIdx > i || (isDelivered && i === currentIdx);
          const isCur = currentIdx === i && !isDelivered;
          return `<div class="progress-step ${isDone ? "is-done" : ""} ${isCur ? "is-current" : ""}">
            <span class="dot">${isDone ? "✓" : i + 1}</span>
            <span>${esc(step)}</span>
          </div>`;
        }).join("")}</div>`
      : `<div class="notice notice--error" style="margin-block:12px">
          ${UI_ICONS.info}
          <div><strong>Order ${esc(status)}:</strong> ${esc(order.rejectionReason || order.cancellationReason || "Contact store support on WhatsApp for details.")}</div>
        </div>`;

    const reviewedKeys = new Set(
      myReviews.filter((r) => r.orderId === order.id).map((r) => r.orderItemId || r.productId)
    );

    const itemsHtml = (order.items || [])
      .map((item) => {
        const img = optimizeImageUrl(item.imageUrl || item.image, 160, "images/logo.jpg");
        const revKey = item.id || item.productId;
        const alreadyReviewed = reviewedKeys.has(revKey) || reviewedKeys.has(item.productId);
        return `<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--border-blush)">
          <img src="${esc(img)}" alt="${esc(item.name)}" width="64" height="64" style="border-radius:8px;object-fit:cover;border:1px solid var(--border-blush);flex-shrink:0">
          <div style="flex:1;min-width:160px">
            <div style="font-weight:700">${esc(item.name)}</div>
            <div class="field-hint">${item.variantName ? `Option: ${esc(item.variantName)} · ` : ""}Qty ${Number(item.quantity ?? item.qty ?? 1)} · ${formatMoney(item.price)} each</div>
          </div>
          <div style="text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:6px">
            <strong>${formatMoney(item.lineTotal ?? Number(item.price) * Number(item.quantity ?? item.qty ?? 1))}</strong>
            ${
              isDelivered
                ? alreadyReviewed
                  ? `<span class="status-badge status-badge--confirmed">Review Submitted</span>`
                  : `<button type="button" class="btn btn-blush btn-sm" data-open-review="${esc(item.id)}" data-product-id="${esc(item.productId)}" data-product-name="${esc(item.name)}" data-variant-name="${esc(item.variantName || "")}">Write Review</button>`
                : ""
            }
          </div>
        </div>`;
      })
      .join("");

    const a = order.address || {};

    root.innerHTML = `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="index.html">Home</a><span class="sep">/</span>
        <a href="orders.html">My Orders</a><span class="sep">/</span>
        <span>#${esc(order.id)}</span>
      </nav>

      <div class="panel" style="display:grid;gap:14px">
        <div style="display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:12px">
          <div>
            <h1 style="font-size:var(--text-2xl);word-break:break-all">Order #${esc(order.id)}</h1>
            <p class="field-hint">Placed on ${esc(formatDate(order.createdAt))}</p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            <span class="status-badge ${statusBadgeClass(status)}">Order: ${esc(status)}</span>
            <span class="status-badge ${statusBadgeClass(order.paymentStatus)}">Payment: ${esc(formatPaymentStatus(order.paymentStatus))}</span>
          </div>
        </div>

        ${progressHtml}

        ${
          order.trackingNote || order.trackingNumber || order.courierName
            ? `<div class="notice">${UI_ICONS.info}<div><strong>Shipping note:</strong> ${esc([order.courierName, order.trackingNumber, order.trackingNote].filter(Boolean).join(" — "))}</div></div>`
            : ""
        }

        <div class="split-layout" style="margin-top:6px">
          <div>
            <h2 style="font-size:var(--text-lg);margin-bottom:6px">Items</h2>
            <div>${itemsHtml || `<p class="field-hint">No line items found.</p>`}</div>
          </div>

          <div style="display:grid;gap:16px">
            <div style="padding:14px;border-radius:var(--radius-sm);background:var(--bg-cream);border:1px solid var(--border-cream)">
              <h2 style="font-size:var(--text-md);margin-bottom:8px">Delivery Address</h2>
              <p style="font-size:var(--text-sm);color:var(--ink-secondary);line-height:1.55">
                <strong>${esc(a.recipientName || order.customerName || "")}</strong><br>
                ${esc(a.house || "")}${a.street ? `, ${esc(a.street)}` : ""}${a.landmark ? `, ${esc(a.landmark)}` : ""}<br>
                ${esc(a.city || "")}, ${esc(a.state || "")} — ${esc(a.pin || "")}<br>
                ${esc(a.country || "India")}<br>
                Mobile: ${esc(a.mobile || order.mobile || "")}
              </p>
            </div>

            <div style="padding:14px;border-radius:var(--radius-sm);background:var(--bg-cream);border:1px solid var(--border-cream)">
              <h2 style="font-size:var(--text-md);margin-bottom:6px">Payment Summary</h2>
              <div class="summary-rows" style="margin-block:8px 0">
                <div class="summary-row"><span>Subtotal</span><span>${formatMoney(order.subtotal)}</span></div>
                <div class="summary-row"><span>Shipping</span><span>${formatMoney(order.shipping ?? order.shippingCharge ?? 0)}</span></div>
                <div class="summary-row summary-row--total"><span>Total</span><span>${formatMoney(order.total)}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      ${isPendingPay ? `<div id="pending-upi-panel" style="margin-top:24px"></div>` : ""}
      <div id="review-form-mount" style="margin-top:24px"></div>
    `;

    if (isPendingPay) {
      const upiId = order.upiIdSnapshot || getUpiId();
      const payeeName = getPayeeName();
      const upiUri = buildUpiUri({ upiId, payeeName, amount: order.total, orderId: order.id });
      const whatsappUrl = buildWhatsAppOrderUrl({
        orderId: order.id,
        customerName: order.customerName || a.recipientName || "",
        email: order.email || state.user.email || "",
        mobile: order.mobile || a.mobile || "",
        items: order.items || [],
        total: order.total,
      });
      renderUpiPaymentPanel(root.querySelector("#pending-upi-panel"), {
        orderId: order.id,
        upiId,
        payeeName,
        amount: order.total,
        upiUri,
        whatsappUrl,
      });
    }

    root.querySelectorAll("[data-open-review]").forEach((btn) => {
      btn.onclick = () =>
        openReviewComposer({
          mount: root.querySelector("#review-form-mount"),
          orderId: order.id,
          orderItemId: btn.dataset.openReview,
          productId: btn.dataset.productId,
          productName: btn.dataset.productName,
          variantName: btn.dataset.variantName || null,
          onDone: render,
        });
    });
  };

  subscribeState((evt) => {
    if (evt === "auth") render();
  });
  await render();
}

function openReviewComposer({ mount, orderId, orderItemId, productId, productName, variantName, onDone }) {
  let rating = 5;
  const uploadedPhotos = [];
  let uploading = false;

  const drawStars = () => {
    const wrap = mount.querySelector("#rev-stars");
    if (!wrap) return;
    wrap.innerHTML = [1, 2, 3, 4, 5]
      .map(
        (n) =>
          `<button type="button" data-star="${n}" class="${n <= rating ? "is-on" : ""}" aria-label="${n} heart${n === 1 ? "" : "s"}">${UI_ICONS.heartFilled}</button>`
      )
      .join("");
    wrap.querySelectorAll("[data-star]").forEach((b) => {
      b.onclick = () => {
        rating = Number(b.dataset.star);
        drawStars();
      };
    });
  };

  const drawThumbs = () => {
    const wrap = mount.querySelector("#rev-previews");
    wrap.innerHTML = uploadedPhotos
      .map(
        (p, idx) => `<div class="upload-thumb">
          <img src="${esc(p.secureUrl)}" alt="Uploaded review photo ${idx + 1}">
          <button type="button" data-rm-photo="${idx}" aria-label="Remove photo">&times;</button>
        </div>`
      )
      .join("");
    wrap.querySelectorAll("[data-rm-photo]").forEach((btn) => {
      btn.onclick = () => {
        uploadedPhotos.splice(Number(btn.dataset.rmPhoto), 1);
        drawThumbs();
      };
    });
  };

  mount.innerHTML = `
    <div class="panel" style="max-width:620px;margin-inline:auto;display:grid;gap:14px">
      <div>
        <span class="oval-label">write a review</span>
        <h2 style="font-size:var(--text-xl);margin-top:8px">${esc(productName)}</h2>
        ${variantName ? `<p class="field-hint">Option: ${esc(variantName)}</p>` : ""}
      </div>

      <form id="review-submit-form" style="display:grid;gap:14px">
        <div class="field">
          <label>Rating <span class="req">*</span></label>
          <div class="star-picker" id="rev-stars"></div>
        </div>

        <div class="field">
          <label for="rev-comment">Written review (optional)</label>
          <textarea id="rev-comment" class="textarea" placeholder="Share what you liked about the quality, paper, or design…"></textarea>
        </div>

        <div class="field">
          <label for="rev-photos">Photos (optional — minimum ${IMAGE_LIMITS.reviewPhotosMinIfProvided} photos if you add any, up to ${IMAGE_LIMITS.reviewPhotosMax})</label>
          <input id="rev-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple class="input" style="padding:8px">
          <div class="progress-bar-track" id="rev-progress-wrap" hidden><div class="progress-bar-fill" id="rev-progress-fill"></div></div>
          <div class="upload-previews" id="rev-previews"></div>
          <span class="field-hint">Reviews are sent for approval before appearing publicly.</span>
        </div>

        <div id="rev-err" class="field-error" hidden></div>

        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="submit" class="btn btn-primary" id="rev-submit-btn">Submit Review</button>
          <button type="button" class="btn btn-ghost" id="rev-cancel-btn">Cancel</button>
        </div>
      </form>
    </div>
  `;

  drawStars();
  mount.scrollIntoView({ behavior: "smooth", block: "center" });

  mount.querySelector("#rev-cancel-btn").onclick = () => {
    mount.innerHTML = "";
  };

  const fileInput = mount.querySelector("#rev-photos");
  const errEl = mount.querySelector("#rev-err");
  const progWrap = mount.querySelector("#rev-progress-wrap");
  const progFill = mount.querySelector("#rev-progress-fill");
  const submitBtn = mount.querySelector("#rev-submit-btn");

  fileInput.onchange = async () => {
    errEl.hidden = true;
    const files = Array.from(fileInput.files || []);
    fileInput.value = "";
    if (!files.length) return;
    if (uploadedPhotos.length + files.length > IMAGE_LIMITS.reviewPhotosMax) {
      errEl.textContent = `You can upload up to ${IMAGE_LIMITS.reviewPhotosMax} photos total.`;
      errEl.hidden = false;
      return;
    }
    for (const f of files) {
      const msg = validateImageFile(f);
      if (msg) {
        errEl.textContent = msg;
        errEl.hidden = false;
        return;
      }
    }

    uploading = true;
    submitBtn.disabled = true;
    progWrap.hidden = false;
    try {
      for (let i = 0; i < files.length; i++) {
        progFill.style.width = "10%";
        const res = await uploadImageToCloudinary(files[i], {
          folder: "dua-and-doodles/reviews",
          onProgress: (pct) => {
            const overall = Math.round(((i + pct / 100) / files.length) * 100);
            progFill.style.width = `${overall}%`;
          },
        });
        uploadedPhotos.push(res);
        drawThumbs();
      }
    } catch (err) {
      errEl.textContent = err.message || "Photo upload failed.";
      errEl.hidden = false;
    } finally {
      uploading = false;
      submitBtn.disabled = false;
      progWrap.hidden = true;
      progFill.style.width = "0%";
    }
  };

  mount.querySelector("#review-submit-form").onsubmit = async (e) => {
    e.preventDefault();
    if (uploading) return;
    errEl.hidden = true;
    if (uploadedPhotos.length > 0 && uploadedPhotos.length < IMAGE_LIMITS.reviewPhotosMinIfProvided) {
      errEl.textContent = `When adding review photos, please upload at least ${IMAGE_LIMITS.reviewPhotosMinIfProvided} photos (or remove the single photo).`;
      errEl.hidden = false;
      return;
    }
    submitBtn.disabled = true;
    try {
      await submitReview({
        orderId,
        orderItemId,
        productId,
        productName,
        variantName,
        rating,
        comment: mount.querySelector("#rev-comment").value,
        photos: uploadedPhotos,
      });
      showToast("Review submitted for approval — thank you!");
      mount.innerHTML = "";
      await onDone();
    } catch (err) {
      errEl.textContent = err.message || "Could not submit review.";
      errEl.hidden = false;
      submitBtn.disabled = false;
    }
  };
}

initOrderDetails();
