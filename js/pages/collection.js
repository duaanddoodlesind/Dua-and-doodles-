/**
 * Single Collection detail controller.
 */
import { esc, getParam, optimizeImageUrl } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell } from "../components/shell.js";
import { renderProductCard, renderSkeletonCards } from "../components/product-card.js";
import { getCollectionById, loadPublishedProducts, productBelongsToCollection } from "../services/store.js";

async function initCollection() {
  const headEl = document.getElementById("collection-head");
  const grid = document.getElementById("collection-grid");
  const id = getParam("id");

  grid.innerHTML = renderSkeletonCards(4);
  await bootShell();

  if (!id) {
    headEl.innerHTML = `<h1>Collection not found</h1>`;
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><a href="collections.html" class="btn btn-primary">View all collections</a></div>`;
    return;
  }

  const [col, products] = await Promise.all([
    getCollectionById(id),
    loadPublishedProducts().catch(() => []),
  ]);

  if (!col) {
    headEl.innerHTML = `<h1>Collection unavailable</h1>`;
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><p>This collection could not be found or is inactive.</p><a href="collections.html" class="btn btn-primary">View collections</a></div>`;
    return;
  }

  const title = col.title || col.name || "Collection";
  document.title = `${title} — Dua and Doodles`;

  const bannerImg = col.bannerImage || col.coverImage || col.image;
  headEl.innerHTML = `
    <span class="oval-label">collection</span>
    <h1>${esc(title)}</h1>
    ${col.description ? `<p>${esc(col.description)}</p>` : ""}
    ${
      bannerImg
        ? `<div style="max-width:720px;margin:18px auto 0;border-radius:var(--radius-md);overflow:hidden;border:1.5px solid var(--border-blush)">
            <img src="${esc(optimizeImageUrl(bannerImg, 1000))}" alt="${esc(title)}" style="width:100%;max-height:320px;object-fit:cover">
          </div>`
        : ""
    }
  `;

  const items = products.filter((p) => {
    if (productBelongsToCollection(p, id)) return true;
    if (Array.isArray(col.productIds) && col.productIds.includes(p.id)) return true;
    return false;
  });

  if (!items.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="empty-state-icon">${UI_ICONS.bag}</div>
      <h2>No products in this collection yet</h2>
      <a href="shop.html" class="btn btn-secondary btn-sm">Browse Shop</a>
    </div>`;
    return;
  }
  grid.innerHTML = items.map(renderProductCard).join("");
}

initCollection();
