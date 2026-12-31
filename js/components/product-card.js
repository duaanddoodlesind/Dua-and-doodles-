/**
 * Reusable product card component with Shortbread-inspired wishlist heart.
 */
import { CATEGORY_MAP } from "../config.js";
import { state } from "../state.js";
import { esc, formatMoney, optimizeImageUrl } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";

export function renderWishlistButton(productId, extraClass = "") {
  const active = state.wishlist.has(productId);
  return `<button
    type="button"
    class="wishlist-btn ${active ? "is-active" : ""} ${extraClass}"
    data-wishlist-btn="${esc(productId)}"
    aria-pressed="${active ? "true" : "false"}"
    aria-label="${active ? "Remove from wishlist" : "Add to wishlist"}"
  >${UI_ICONS.heart}</button>`;
}

export function renderProductCard(product) {
  const catName = CATEGORY_MAP[product.category]?.name || "";
  const primaryImg = optimizeImageUrl(product.images?.[0], 560, "images/logo.jpg");
  const isNew = Boolean(product.newArrival);
  const isBest = Boolean(product.bestSeller);
  const badgeHtml = isNew
    ? `<span class="tag-badge tag-badge--blush">New</span>`
    : isBest
      ? `<span class="tag-badge">Best Seller</span>`
      : "";
  const variantHint =
    Number(product.variantCount || 0) > 0
      ? `<span class="product-card-variants">${Number(product.variantCount)} options</span>`
      : product.hasVariants
        ? `<span class="product-card-variants">Options</span>`
        : "";

  return `<article class="product-card">
    <div class="product-card-media">
      <a href="product.html?id=${encodeURIComponent(product.id)}" aria-label="${esc(product.name)}">
        <img src="${esc(primaryImg)}" alt="${esc(product.name)}" loading="lazy" decoding="async" width="400" height="400">
      </a>
      ${badgeHtml ? `<div class="product-card-badges">${badgeHtml}</div>` : ""}
      ${renderWishlistButton(product.id)}
    </div>
    <div class="product-card-body">
      ${catName ? `<span class="product-card-cat">${esc(catName)}</span>` : ""}
      <h3 class="product-card-title">
        <a href="product.html?id=${encodeURIComponent(product.id)}">${esc(product.name)}</a>
      </h3>
      <div class="product-card-meta">
        <span class="product-card-price">${formatMoney(product.price)}</span>
        ${variantHint}
      </div>
    </div>
  </article>`;
}

export function renderSkeletonCards(count = 4) {
  return Array.from({ length: count })
    .map(
      () => `<div class="skeleton-card" aria-hidden="true">
        <div class="skeleton sk-img"></div>
        <div class="sk-body">
          <div class="skeleton" style="height:10px;width:45%"></div>
          <div class="skeleton" style="height:14px;width:85%"></div>
          <div class="skeleton" style="height:16px;width:35%;margin-top:4px"></div>
        </div>
      </div>`
    )
    .join("");
}

export function renderReviewCard(review, { showProductLink = false } = {}) {
  const rating = Math.max(1, Math.min(5, Math.round(Number(review.rating || 5))));
  const heartsHtml = Array.from({ length: 5 })
    .map(
      (_, i) =>
        `<span style="color:${i < rating ? "#f4a6be" : "#efe2e7"}">${UI_ICONS.heartFilled}</span>`
    )
    .join("");

  const photos = Array.isArray(review.photos) ? review.photos : [];
  const photosHtml = photos.length
    ? `<div class="review-photos">${photos
        .map((p) => {
          const thumb = optimizeImageUrl(p, 240);
          const full = optimizeImageUrl(p, 1200);
          return `<button type="button" data-lightbox-src="${esc(full)}" aria-label="View review photo">
            <img src="${esc(thumb)}" alt="Customer review photo" loading="lazy">
          </button>`;
        })
        .join("")}</div>`
    : "";

  const dateText = review.createdAt?.toDate
    ? review.createdAt.toDate().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "";

  return `<article class="review-card">
    <div class="review-card-top">
      <div>
        <div class="review-author">${esc(review.customerName || "Customer")}</div>
        ${dateText ? `<div class="review-date">${esc(dateText)}</div>` : ""}
      </div>
      <div class="stars" aria-label="${rating} out of 5 hearts">${heartsHtml}</div>
    </div>
    ${review.comment ? `<p class="review-text">${esc(review.comment)}</p>` : ""}
    ${photosHtml}
    ${
      showProductLink && review.productId
        ? `<div class="review-product-ref"><a href="product.html?id=${encodeURIComponent(review.productId)}">${esc(review.productName || "View product")}${review.variantName ? ` · ${esc(review.variantName)}` : ""}</a></div>`
        : review.variantName
          ? `<div class="review-product-ref">${esc(review.variantName)}</div>`
          : ""
    }
  </article>`;
}
