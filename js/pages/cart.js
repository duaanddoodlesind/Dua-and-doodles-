/**
 * Cart page controller — displays resolved Firestore prices/variants,
 * shipping charge from store settings, quantity edits, item removal, and checkout CTA.
 */
import { state, subscribeState } from "../state.js";
import { esc, formatMoney, optimizeImageUrl, showToast } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell, openLoginModal } from "../components/shell.js";
import { resolveCartLines, updateCartItemQty, removeCartItem } from "../services/cart.js";

async function initCart() {
  const root = document.getElementById("cart-root");
  await bootShell();

  const render = async () => {
    root.innerHTML = `<div class="panel" style="text-align:center;padding:36px">Loading your cart…</div>`;
    const { lines, subtotal, shipping, total, removedNames } = await resolveCartLines();

    if (removedNames.length > 0) {
      showToast("Some unavailable items were skipped from your cart.", "error");
    }

    if (!lines.length) {
      root.innerHTML = `<div class="empty-state">
        <div class="empty-state-icon">${UI_ICONS.bag}</div>
        <h2>Your cart is empty</h2>
        <p>${
          state.user
            ? "Browse our stationery collection and add your favourite pieces."
            : "Add items while browsing, or sign in with Google to view your saved cart."
        }</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">
          <a href="shop.html" class="btn btn-primary">Shop Stationery</a>
          ${!state.user ? `<button type="button" class="btn btn-secondary" data-open-login>Sign in with Google</button>` : ""}
        </div>
      </div>`;
      return;
    }

    const itemsHtml = lines
      .map((item) => {
        const img = optimizeImageUrl(item.image, 220, "images/logo.jpg");
        return `<article class="cart-item">
          <a href="product.html?id=${encodeURIComponent(item.productId)}">
            <img src="${esc(img)}" alt="${esc(item.name)}" class="cart-item-img" width="88" height="88" loading="lazy">
          </a>
          <div class="cart-item-body">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
              <div>
                <a href="product.html?id=${encodeURIComponent(item.productId)}" class="cart-item-title">${esc(item.name)}</a>
                ${item.variantName ? `<div class="cart-item-variant">Option: ${esc(item.variantName)}</div>` : ""}
                <div class="field-hint">${formatMoney(item.price)} each</div>
              </div>
              <button type="button" class="icon-btn" data-remove="${esc(item.key)}" aria-label="Remove ${esc(item.name)}" style="width:34px;height:34px;color:var(--ink-muted)">
                ${UI_ICONS.trash}
              </button>
            </div>
            <div class="cart-item-footer">
              <div class="qty-control">
                <button type="button" data-qty-key="${esc(item.key)}" data-qty-next="${item.qty - 1}" aria-label="Decrease quantity">−</button>
                <span>${item.qty}</span>
                <button type="button" data-qty-key="${esc(item.key)}" data-qty-next="${item.qty + 1}" aria-label="Increase quantity">+</button>
              </div>
              <span class="cart-item-price">${formatMoney(item.lineTotal)}</span>
            </div>
          </div>
        </article>`;
      })
      .join("");

    root.innerHTML = `
      ${
        !state.user
          ? `<div class="notice" style="margin-bottom:16px">${UI_ICONS.info}<span>You're browsing as a guest. Guest cart items are held in memory only and disappear if you leave or reload. Sign in with Google to save your cart and check out.</span></div>`
          : ""
      }
      <div class="split-layout">
        <div class="cart-list">${itemsHtml}</div>

        <aside class="panel summary-box" aria-label="Order summary">
          <h2 style="font-size:var(--text-lg)">Order Summary</h2>
          <div class="summary-rows">
            <div class="summary-row"><span>Subtotal (${lines.reduce((n, l) => n + l.qty, 0)} items)</span><span>${formatMoney(subtotal)}</span></div>
            <div class="summary-row"><span>Shipping</span><span>${formatMoney(shipping)}</span></div>
            <div class="summary-row summary-row--total"><span>Total</span><span>${formatMoney(total)}</span></div>
          </div>
          ${
            state.user
              ? `<a href="checkout.html" class="btn btn-primary btn-block">Proceed to Checkout</a>`
              : `<button type="button" class="btn btn-primary btn-block" id="cart-login-checkout">Sign in with Google to Checkout</button>`
          }
          <a href="shop.html" class="btn btn-ghost btn-block btn-sm" style="margin-top:8px">Continue shopping</a>
        </aside>
      </div>
    `;

    root.querySelectorAll("[data-qty-key]").forEach((btn) => {
      btn.onclick = async () => {
        await updateCartItemQty(btn.dataset.qtyKey, Number(btn.dataset.qtyNext));
        render();
      };
    });

    root.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.onclick = async () => {
        await removeCartItem(btn.dataset.remove);
        render();
      };
    });

    root.querySelector("#cart-login-checkout")?.addEventListener("click", () => {
      openLoginModal("Sign in with Google to continue to checkout. Guest checkout is not available.", () => {
        window.location.href = "checkout.html";
      });
    });
  };

  const safeRender = () =>
    render().catch((err) => {
      console.error(err);
      root.innerHTML = `<div class="empty-state"><h2>Could not load your cart</h2><p>Please check your connection and reload the page.</p></div>`;
    });

  subscribeState((evt) => {
    if (evt === "auth" || evt === "settings") safeRender();
  });
  await safeRender();
}

initCart();
