/**
 * Shop & Category listing controller — Firestore published products,
 * category filtering, search, sorting, empty states.
 */
import { CATEGORIES, CATEGORY_MAP } from "../config.js";
import { esc, getParam, debounce } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell } from "../components/shell.js";
import { renderProductCard, renderSkeletonCards } from "../components/product-card.js";
import { loadPublishedProducts } from "../services/store.js";

async function initShop() {
  const grid = document.getElementById("shop-grid");
  const chipsEl = document.getElementById("category-chips");
  const searchInput = document.getElementById("shop-search");
  const sortSelect = document.getElementById("shop-sort");
  const headingEl = document.getElementById("shop-heading");
  const subEl = document.getElementById("shop-subtitle");
  const countEl = document.getElementById("results-count");

  let activeCat = getParam("category");
  if (activeCat && !CATEGORY_MAP[activeCat]) activeCat = "";
  const initialQuery = getParam("q");
  const initialFilter = getParam("filter"); // featured | new | bestsellers

  if (searchInput) searchInput.value = initialQuery;
  if (sortSelect && initialFilter === "new") sortSelect.value = "newest";
  if (grid) grid.innerHTML = renderSkeletonCards(8);

  const renderChips = () => {
    const items = [{ id: "", name: "All Products" }, ...CATEGORIES];
    chipsEl.innerHTML = items
      .map(
        (c) =>
          `<button type="button" class="chip ${c.id === activeCat ? "is-active" : ""}" data-cat="${esc(c.id)}">${esc(c.name)}</button>`
      )
      .join("");
    chipsEl.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.onclick = () => {
        activeCat = btn.dataset.cat;
        const url = new URL(window.location.href);
        if (activeCat) url.searchParams.set("category", activeCat);
        else url.searchParams.delete("category");
        window.history.replaceState({}, "", url);
        renderChips();
        updateHeader();
        draw();
      };
    });
  };

  const updateHeader = () => {
    if (activeCat && CATEGORY_MAP[activeCat]) {
      headingEl.textContent = CATEGORY_MAP[activeCat].name;
      subEl.textContent = `Browse published ${CATEGORY_MAP[activeCat].name.toLowerCase()} from Dua and Doodles.`;
      document.title = `${CATEGORY_MAP[activeCat].name} — Dua and Doodles`;
    } else if (initialFilter === "featured") {
      headingEl.textContent = "Featured Products";
      subEl.textContent = "Handpicked stationery favourites.";
    } else if (initialFilter === "new") {
      headingEl.textContent = "New Arrivals";
      subEl.textContent = "Freshly added pieces from our store.";
    } else if (initialFilter === "bestsellers") {
      headingEl.textContent = "Best Sellers";
      subEl.textContent = "Selected favourites from Dua and Doodles.";
    } else {
      headingEl.textContent = "Shop Stationery";
      subEl.textContent = "Explore journals, planners, bookmarks, notebooks, sticker sheets, keychains, and cards.";
      document.title = "Shop — Dua and Doodles";
    }
  };

  let allProducts = [];

  const draw = () => {
    const q = (searchInput.value || "").trim().toLowerCase();
    const sort = sortSelect.value;

    let list = allProducts.filter((p) => {
      if (activeCat && p.category !== activeCat) return false;
      if (initialFilter === "featured" && !p.featured) return false;
      if (initialFilter === "new" && !p.newArrival) return false;
      if (initialFilter === "bestsellers" && !p.bestSeller) return false;
      if (q) {
        const hay = `${p.name || ""} ${p.shortDescription || ""} ${CATEGORY_MAP[p.category]?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sort === "price-asc") return Number(a.price || 0) - Number(b.price || 0);
      if (sort === "price-desc") return Number(b.price || 0) - Number(a.price || 0);
      if (sort === "newest") return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      if (sort === "name-asc") return String(a.name || "").localeCompare(String(b.name || ""));
      return Number(!!b.featured) - Number(!!a.featured);
    });

    countEl.textContent = `${list.length} product${list.length === 1 ? "" : "s"}`;
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
        <div class="empty-state-icon">${UI_ICONS.search}</div>
        <h2>No products found</h2>
        <p>${
          q
            ? `We couldn't find any products matching "${esc(searchInput.value.trim())}". Try another keyword or clear your filters.`
            : "There are no published products in this category yet."
        }</p>
        <a href="shop.html" class="btn btn-secondary btn-sm">View all products</a>
      </div>`;
      return;
    }
    grid.innerHTML = list.map(renderProductCard).join("");
  };

  renderChips();
  updateHeader();
  await bootShell();

  try {
    allProducts = await loadPublishedProducts();
  } catch (err) {
    console.error("[shop.load]", err);
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <h2>Could not load products</h2>
      <p>Please check your internet connection and refresh the page.</p>
    </div>`;
    return;
  }

  searchInput.addEventListener("input", debounce(draw, 160));
  sortSelect.addEventListener("change", draw);
  draw();
}

initShop();
