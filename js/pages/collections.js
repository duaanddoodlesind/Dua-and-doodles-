/**
 * Collections index controller.
 */
import { esc, optimizeImageUrl } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell } from "../components/shell.js";
import { loadCollections } from "../services/store.js";

async function initCollections() {
  const grid = document.getElementById("collections-list");
  await bootShell();
  const collections = await loadCollections();

  if (!collections.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="empty-state-icon">${UI_ICONS.bag}</div>
      <h2>Collections coming soon</h2>
      <p>Seasonal and special collections created in the Admin Panel will appear here.</p>
      <a href="shop.html" class="btn btn-primary btn-sm">Browse all products</a>
    </div>`;
    return;
  }

  grid.innerHTML = collections
    .map((c) => {
      const img = optimizeImageUrl(c.coverImage || c.image, 720, "images/logo.jpg");
      return `<a class="collection-card" href="collection.html?id=${encodeURIComponent(c.id)}">
        <div class="collection-card-img"><img src="${esc(img)}" alt="${esc(c.title || c.name || "Collection")}" loading="lazy"></div>
        <div class="collection-card-body">
          <h2>${esc(c.title || c.name || "Collection")}</h2>
          ${c.description ? `<p>${esc(c.description)}</p>` : ""}
        </div>
      </a>`;
    })
    .join("");
}

initCollections();
