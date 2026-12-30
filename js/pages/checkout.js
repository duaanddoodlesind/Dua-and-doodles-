/**
 * Checkout & Manual UPI Payment controller.
 * - Blocks guest checkout completely (Google Sign-In required).
 * - Requires a valid complete profile and valid delivery address.
 * - Re-validates product/variant prices & shipping charge from Firestore.
 * - Prevents double order submissions.
 * - Saves order as Pending / pending_verification.
 * - Renders local UPI QR + WhatsApp continuation link.
 * - Sends non-blocking EmailJS admin new-order alert (never customer confirmation!).
 */
import { state, subscribeState } from "../state.js";
import { esc, formatMoney, optimizeImageUrl, showToast } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell, openLoginModal } from "../components/shell.js";
import { renderUpiPaymentPanel } from "../components/qr-panel.js";
import { saveAddress, isProfileComplete } from "../services/auth.js";
import { resolveCartLines } from "../services/cart.js";
import { createPendingOrder } from "../services/orders.js";
import { sendAdminNewOrderAlert } from "../services/email.js";

let selectedAddressId = null;
let showNewAddressForm = false;
let submitting = false;
let orderCompleted = false;

async function initCheckout() {
  const root = document.getElementById("checkout-root");
  await bootShell();

  const render = async () => {
    if (orderCompleted) return;

    if (!state.user) {
      root.innerHTML = `<div class="empty-state" style="max-width:520px;margin-inline:auto">
        <div class="empty-state-icon">${UI_ICONS.user}</div>
        <h2>Sign in required for checkout</h2>
        <p>Please sign in with Google to enter your delivery address and place an order. Guest checkout is not available.</p>
        <button type="button" class="btn btn-primary" id="checkout-signin-btn">Sign in with Google</button>
        <a href="shop.html" class="btn btn-ghost btn-sm">Return to Shop</a>
      </div>`;
      root.querySelector("#checkout-signin-btn").onclick = () =>
        openLoginModal("Sign in with Google to complete your order.");
      return;
    }

    const { lines, subtotal, shipping, total } = await resolveCartLines({ forceRefresh: false });

    if (!lines.length) {
      root.innerHTML = `<div class="empty-state">
        <div class="empty-state-icon">${UI_ICONS.bag}</div>
        <h2>Your cart is empty</h2>
        <p>Add stationery items before proceeding to checkout.</p>
        <a href="shop.html" class="btn btn-primary">Browse Products</a>
      </div>`;
      return;
    }

    const addresses = state.addresses || [];
    if (!selectedAddressId && addresses.length > 0) {
      selectedAddressId = (addresses.find((a) => a.isPrimary) || addresses[0]).id;
    }
    if (addresses.length === 0) showNewAddressForm = true;

    const addressesHtml = addresses.length
      ? `<div class="address-grid">${addresses
          .map(
            (a) => `<label class="address-card ${a.id === selectedAddressId && !showNewAddressForm ? "is-selected" : ""}">
              <div class="address-card-head">
                <strong>${esc(a.recipientName)}</strong>
                <input type="radio" name="selectedAddress" value="${esc(a.id)}" ${a.id === selectedAddressId && !showNewAddressForm ? "checked" : ""}>
              </div>
              <div style="color:var(--ink-secondary)">
                ${esc(a.house)}, ${esc(a.street)}${a.landmark ? `, ${esc(a.landmark)}` : ""}<br>
                ${esc(a.city)}, ${esc(a.state)} — ${esc(a.pin)}<br>
                ${esc(a.country || "India")}
              </div>
              <div class="field-hint">Mobile: ${esc(a.mobile)} ${a.isPrimary ? "· Primary" : ""}</div>
            </label>`
          )
          .join("")}</div>`
      : "";

    const summaryItemsHtml = lines
      .map(
        (l) => `<div style="display:flex;align-items:center;gap:10px;padding-block:8px;border-bottom:1px solid var(--border-blush)">
          <img src="${esc(optimizeImageUrl(l.image, 120, "images/logo.jpg"))}" alt="" width="48" height="48" style="border-radius:6px;object-fit:cover;border:1px solid var(--border-blush);flex-shrink:0">
          <div style="flex:1;min-width:0">
            <div style="font-size:var(--text-sm);font-weight:700;line-height:1.25">${esc(l.name)}</div>
            <div class="field-hint">${l.variantName ? `${esc(l.variantName)} · ` : ""}Qty ${l.qty}</div>
          </div>
          <span style="font-weight:700;font-size:var(--text-sm);white-space:nowrap">${formatMoney(l.lineTotal)}</span>
        </div>`
      )
      .join("");

    root.innerHTML = `
      ${
        !isProfileComplete()
          ? `<div class="notice notice--warn" style="margin-bottom:16px">${UI_ICONS.info}<span>Please complete your profile (Full Name &amp; Mobile Number) in <a href="account.html" style="text-decoration:underline;font-weight:700">My Account</a> before placing your order.</span></div>`
          : ""
      }
      <div class="split-layout">
        <div class="panel" style="display:grid;gap:16px">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
            <h2 style="font-size:var(--text-xl)">Delivery Address</h2>
            ${
              addresses.length > 0
                ? `<button type="button" class="btn btn-secondary btn-sm" id="toggle-new-addr-btn">${showNewAddressForm ? "Use saved address" : "+ Add new address"}</button>`
                : ""
            }
          </div>

          ${!showNewAddressForm ? addressesHtml : ""}

          ${
            showNewAddressForm
              ? `<form id="checkout-new-addr-form" style="display:grid;gap:12px">
                  <div class="form-grid-2">
                    <div class="field"><label for="co-name">Recipient name <span class="req">*</span></label><input id="co-name" class="input" required value="${esc(state.profile?.fullName || state.user.displayName || "")}"></div>
                    <div class="field"><label for="co-mobile">Mobile number <span class="req">*</span></label><input id="co-mobile" class="input" type="tel" inputmode="numeric" maxlength="10" pattern="[6-9][0-9]{9}" required value="${esc(state.profile?.mobile || "")}" placeholder="10-digit mobile"></div>
                  </div>
                  <div class="field"><label for="co-house">House / flat / building <span class="req">*</span></label><input id="co-house" class="input" required></div>
                  <div class="field"><label for="co-street">Street / area <span class="req">*</span></label><input id="co-street" class="input" required></div>
                  <div class="field"><label for="co-landmark">Landmark (optional)</label><input id="co-landmark" class="input"></div>
                  <div class="form-grid-2">
                    <div class="field"><label for="co-city">City <span class="req">*</span></label><input id="co-city" class="input" required></div>
                    <div class="field"><label for="co-state">State <span class="req">*</span></label><input id="co-state" class="input" required></div>
                  </div>
                  <div class="form-grid-2">
                    <div class="field"><label for="co-pin">PIN code <span class="req">*</span></label><input id="co-pin" class="input" inputmode="numeric" maxlength="6" pattern="[1-9][0-9]{5}" required placeholder="6-digit PIN"></div>
                    <div class="field"><label for="co-country">Country</label><input id="co-country" class="input" value="India" readonly></div>
                  </div>
                  <div class="field"><label for="co-email">Email (from Google)</label><input id="co-email" class="input" type="email" value="${esc(state.user.email || "")}" readonly></div>
                  <label style="display:inline-flex;align-items:center;gap:8px;font-size:var(--text-sm);cursor:pointer">
                    <input type="checkbox" id="co-save-primary" ${addresses.length === 0 ? "checked" : ""}> Set as primary address
                  </label>
                  <div id="co-addr-err" class="field-error" hidden></div>
                  <button type="submit" class="btn btn-secondary">Save &amp; use this address</button>
                </form>`
              : ""
          }

          <div class="notice" style="margin-top:4px">
            ${UI_ICONS.info}
            <div>
              <strong>How UPI payment works:</strong> After you place the order, we'll show a QR code for the exact payable amount. Scan with any UPI app, then continue to WhatsApp to attach your payment screenshot for manual verification.
            </div>
          </div>
        </div>

        <aside class="panel summary-box" aria-label="Checkout summary">
          <h2 style="font-size:var(--text-lg);margin-bottom:8px">Order Summary</h2>
          <div>${summaryItemsHtml}</div>
          <div class="summary-rows">
            <div class="summary-row"><span>Subtotal</span><span>${formatMoney(subtotal)}</span></div>
            <div class="summary-row"><span>Shipping charge</span><span>${formatMoney(shipping)}</span></div>
            <div class="summary-row summary-row--total"><span>Payable Amount</span><span>${formatMoney(total)}</span></div>
          </div>
          <div id="checkout-error" class="field-error" style="margin-bottom:10px" hidden></div>
          <button type="button" class="btn btn-primary btn-block" id="place-order-btn" ${showNewAddressForm ? "disabled" : ""}>
            Place Order &amp; Generate UPI QR
          </button>
          <p class="field-hint" style="text-align:center;margin-top:8px">
            ${showNewAddressForm ? "Save your delivery address above first to continue." : "Order is created as Pending Verification until payment is checked."}
          </p>
        </aside>
      </div>
    `;

    root.querySelectorAll('input[name="selectedAddress"]').forEach((radio) => {
      radio.onchange = () => {
        selectedAddressId = radio.value;
        root.querySelectorAll(".address-card").forEach((c) => c.classList.remove("is-selected"));
        radio.closest(".address-card")?.classList.add("is-selected");
      };
    });

    root.querySelector("#toggle-new-addr-btn")?.addEventListener("click", () => {
      showNewAddressForm = !showNewAddressForm;
      render();
    });

    root.querySelector("#checkout-new-addr-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = root.querySelector("#co-addr-err");
      errEl.hidden = true;
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        const newId = await saveAddress({
          recipientName: root.querySelector("#co-name").value,
          mobile: root.querySelector("#co-mobile").value,
          house: root.querySelector("#co-house").value,
          street: root.querySelector("#co-street").value,
          landmark: root.querySelector("#co-landmark").value,
          city: root.querySelector("#co-city").value,
          state: root.querySelector("#co-state").value,
          pin: root.querySelector("#co-pin").value,
          country: "India",
          isPrimary: root.querySelector("#co-save-primary").checked,
        });
        selectedAddressId = newId;
        showNewAddressForm = false;
        showToast("Address saved");
        await render();
      } catch (err) {
        errEl.textContent = err.message || "Could not save address.";
        errEl.hidden = false;
        btn.disabled = false;
      }
    });

    root.querySelector("#place-order-btn")?.addEventListener("click", async (e) => {
      if (submitting) return;
      const errEl = root.querySelector("#checkout-error");
      errEl.hidden = true;

      if (!isProfileComplete()) {
        errEl.textContent = "Please complete your profile (Full Name and Mobile Number) in My Account first.";
        errEl.hidden = false;
        return;
      }

      const address = state.addresses.find((a) => a.id === selectedAddressId);
      if (!address) {
        errEl.textContent = "Please select or add a delivery address.";
        errEl.hidden = false;
        return;
      }

      submitting = true;
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = "Creating order…";

      try {
        const result = await createPendingOrder({ address });
        orderCompleted = true;

        // Render local UPI QR payment panel immediately (zero automatic paid status!)
        renderUpiPaymentPanel(root, {
          orderId: result.orderId,
          upiId: result.upiId,
          payeeName: result.payeeName,
          amount: result.order.total,
          upiUri: result.upiUri,
          whatsappUrl: result.whatsappUrl,
        });
        window.scrollTo({ top: 0, behavior: "smooth" });

        // Non-blocking Admin New Order Alert via EmailJS (never sends customer confirmation!)
        sendAdminNewOrderAlert(result.order);
      } catch (err) {
        console.error("[checkout.placeOrder]", err);
        errEl.textContent = err.message || "Could not place order. Please check your connection and try again.";
        errEl.hidden = false;
        btn.disabled = false;
        btn.textContent = "Place Order & Generate UPI QR";
      } finally {
        submitting = false;
      }
    });
  };

  const safeRender = () =>
    render().catch((err) => {
      console.error(err);
      root.innerHTML = `<div class="empty-state"><h2>Could not load checkout</h2><p>Please check your connection and reload the page.</p></div>`;
    });

  subscribeState((evt) => {
    if ((evt === "auth" || evt === "profile") && !orderCompleted) safeRender();
  });
  await safeRender();
}

initCheckout();
