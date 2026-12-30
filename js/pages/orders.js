/**
 * Customer Orders list controller.
 */
import { state, subscribeState } from "../state.js";
import { esc, formatDate, formatMoney, statusBadgeClass, formatPaymentStatus } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell, openLoginModal } from "../components/shell.js";
import { fetchCustomerOrders } from "../services/orders.js";

async function initOrders() {
  const root = document.getElementById("orders-root");
  await bootShell();

  const render = async () => {
    if (!state.user) {
      root.innerHTML = `<div class="empty-state" style="max-width:520px;margin-inline:auto">
        <div class="empty-state-icon">${UI_ICONS.bag}</div>
        <h2>Sign in to view your orders</h2>
        <p>Your order history is linked to your Google account.</p>
        <button type="button" class="btn btn-primary" id="orders-signin-btn">Sign in with Google</button>
      </div>`;
      root.querySelector("#orders-signin-btn").onclick = () => openLoginModal();
      return;
    }

    root.innerHTML = `<div class="panel" style="text-align:center;padding:32px">Loading your orders…</div>`;
    let orders = [];
    try {
      orders = await fetchCustomerOrders(state.user.uid);
    } catch (err) {
      console.error("[orders.load]", err);
      root.innerHTML = `<div class="empty-state"><h2>Could not load orders</h2><p>Please check your connection and try again.</p></div>`;
      return;
    }

    const tabsHtml = `
      <div class="account-tabs">
        <a href="account.html" class="chip">Profile &amp; Addresses</a>
        <a href="orders.html" class="chip is-active">My Orders</a>
        <a href="wishlist.html" class="chip">Wishlist</a>
        <a href="cart.html" class="chip">Cart</a>
      </div>`;

    if (!orders.length) {
      root.innerHTML = `${tabsHtml}<div class="empty-state">
        <div class="empty-state-icon">${UI_ICONS.bag}</div>
        <h2>No orders yet</h2>
        <p>Once you place an order, you can track its status and leave reviews after delivery.</p>
        <a href="shop.html" class="btn btn-primary btn-sm">Start Shopping</a>
      </div>`;
      return;
    }

    const listHtml = orders
      .map(
        (o) => `<article class="order-card">
          <div class="order-card-head">
            <div>
              <div class="order-id">Order #${esc(o.id)}</div>
              <div class="field-hint">Placed ${esc(formatDate(o.createdAt))}</div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
              <span class="status-badge ${statusBadgeClass(o.status)}">${esc(o.status || "Pending")}</span>
              <span class="status-badge ${statusBadgeClass(o.paymentStatus)}">${esc(formatPaymentStatus(o.paymentStatus))}</span>
            </div>
          </div>
          ${o.itemsSummary ? `<p style="font-size:var(--text-sm);color:var(--ink-secondary)">${esc(o.itemsSummary)}</p>` : ""}
          ${
            o.rejectionReason || o.cancellationReason
              ? `<div class="notice notice--error" style="padding:8px 12px;font-size:var(--text-xs)"><span>Reason: ${esc(o.rejectionReason || o.cancellationReason)}</span></div>`
              : ""
          }
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
            <strong style="font-family:var(--font-display);font-size:var(--text-lg)">Total: ${formatMoney(o.total)}</strong>
            <a href="order-details.html?id=${encodeURIComponent(o.id)}" class="btn btn-secondary btn-sm">View Details${o.status === "Delivered" ? " &amp; Review" : ""}</a>
          </div>
        </article>`
      )
      .join("");

    root.innerHTML = `${tabsHtml}<div style="display:grid;gap:14px">${listHtml}</div>`;
  };

  subscribeState((evt) => {
    if (evt === "auth") render();
  });
  await render();
}

initOrders();
