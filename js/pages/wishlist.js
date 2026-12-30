/**
 * Wishlist page controller — displays real saved products (Firestore for signed-in users,
 * transient in-memory for guests) and re-renders cleanly when hearts are toggled off.
 */
import { state, subscribeState } from "../state.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell } from "../components/shell.js";
import { renderProductCard, renderSkeletonCards } from "../components/product-card.js";
import { loadPublishedProducts } from "../services/store.js";

async function initWishlist() {
  const grid = document.getElementById("wishlist-grid");
  const noteEl = document.getElementById("wishlist-note");
  grid.innerHTML = renderSkeletonCards(4);

  await bootShell();
  const products = await loadPublishedProducts().catch(() => []);

  const draw = () => {
    if (noteEl) {
      noteEl.hidden = Boolean(state.user);
    }
    const saved = products.filter((p) => state.wishlist.has(p.id));
    if (!saved.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <div class="empty-state-icon">${UI_ICONS.heart}</div>
        <h2>Your wishlist is empty</h2>
        <p>${
          state.user
            ? "Tap the heart on any product to save it here for later."
            : "Tap the heart on any product to save it temporarily, or sign in with Google to keep your wishlist saved permanently."
        }</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center">
          <a href="shop.html" class="btn btn-primary btn-sm">Explore Shop</a>
          ${!state.user ? `<button type="button" class="btn btn-secondary btn-sm" data-open-login>Sign in with Google</button>` : ""}
        </div>
      </div>`;
      return;
    }
    grid.innerHTML = saved.map(renderProductCard).join("");
  };

  subscribeState((evt) => {
    if (evt === "wishlist" || evt === "auth") draw();
  });
  draw();
}

initWishlist();
