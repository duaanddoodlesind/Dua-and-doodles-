/**
 * Product Detail Page controller.
 * CRITICAL RULE: Product variants are INDEPENDENT REPLACEMENT versions.
 * Selecting a variant completely replaces the displayed price, gallery (1–5 images),
 * short description, and full description. NEVER add base price + variant price.
 */
import { CATEGORY_MAP, IMAGE_LIMITS } from "../config.js";
import { state } from "../state.js";
import { esc, formatMoney, getParam, optimizeImageUrl, showToast } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { bootShell, openLoginModal } from "../components/shell.js";
import { renderWishlistButton, renderReviewCard } from "../components/product-card.js";
import { getProductById, loadProductVariants } from "../services/store.js";
import { addToCart } from "../services/cart.js";
import { loadApprovedReviews } from "../services/reviews.js";

async function initProduct() {
  const root = document.getElementById("product-root");
  const reviewsRoot = document.getElementById("product-reviews-root");
  const productId = getParam("id");

  if (!productId) {
    root.innerHTML = `<div class="empty-state"><h1>Product not found</h1><p>Missing product reference.</p><a href="shop.html" class="btn btn-primary">Back to Shop</a></div>`;
    await bootShell();
    return;
  }

  await bootShell();

  let product = null;
  let variants = [];
  let reviews = [];

  try {
    [product, variants, reviews] = await Promise.all([
      getProductById(productId),
      loadProductVariants(productId),
      loadApprovedReviews({ productId, max: 30 }),
    ]);
  } catch (err) {
    console.error("[product.load]", err);
    root.innerHTML = `<div class="empty-state"><h1>Could not load product</h1><p>Please check your connection and try again.</p></div>`;
    return;
  }

  if (!product) {
    root.innerHTML = `<div class="empty-state"><h1>Product unavailable</h1><p>This product is not published or could not be found.</p><a href="shop.html" class="btn btn-primary">Browse Shop</a></div>`;
    return;
  }

  document.title = `${product.name} — Dua and Doodles`;
  const cat = CATEGORY_MAP[product.category];
  let selectedVariant = null;
  let activeImgIdx = 0;
  let quantity = 1;

  const getActiveData = () => selectedVariant || product;
  const getActiveImages = () => {
    const active = getActiveData();
    const list = Array.isArray(active.images) && active.images.length
      ? active.images
      : Array.isArray(product.images)
        ? product.images
        : [];
    return list.slice(0, IMAGE_LIMITS.productGalleryMax);
  };

  const render = () => {
    const active = getActiveData();
    const images = getActiveImages();
    if (activeImgIdx >= images.length) activeImgIdx = 0;
    const mainImg = optimizeImageUrl(images[activeImgIdx], 960, "images/logo.jpg");

    const shortDesc = active.shortDescription ?? product.shortDescription ?? "";
    const fullDesc = active.fullDescription ?? active.description ?? product.fullDescription ?? product.description ?? "";

    const thumbsHtml =
      images.length > 1
        ? `<div class="pdp-thumbs">${images
            .map(
              (img, idx) =>
                `<button type="button" class="pdp-thumb ${idx === activeImgIdx ? "is-active" : ""}" data-thumb="${idx}" aria-label="View image ${idx + 1}">
                  <img src="${esc(optimizeImageUrl(img, 180))}" alt="">
                </button>`
            )
            .join("")}</div>`
        : "";

    const variantsHtml = variants.length
      ? `<div class="variant-group">
          <span class="variant-group-label">Options</span>
          <div class="variant-options" role="radiogroup" aria-label="Product options">
            <button type="button" class="variant-btn ${!selectedVariant ? "is-active" : ""}" data-variant-id="" role="radio" aria-checked="${!selectedVariant}">
              <span>${esc(product.baseOptionLabel || "Original")}</span>
              <span class="v-price">${formatMoney(product.price)}</span>
            </button>
            ${variants
              .map(
                (v) =>
                  `<button type="button" class="variant-btn ${selectedVariant?.id === v.id ? "is-active" : ""}" data-variant-id="${esc(v.id)}" role="radio" aria-checked="${selectedVariant?.id === v.id}">
                    <span>${esc(v.name)}</span>
                    <span class="v-price">${formatMoney(v.price)}</span>
                  </button>`
              )
              .join("")}
          </div>
        </div>`
      : "";

    root.innerHTML = `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="index.html">Home</a><span class="sep">/</span>
        <a href="shop.html">Shop</a><span class="sep">/</span>
        ${cat ? `<a href="shop.html?category=${encodeURIComponent(cat.id)}">${esc(cat.name)}</a><span class="sep">/</span>` : ""}
        <span>${esc(product.name)}</span>
      </nav>

      <div class="pdp-grid">
        <div class="pdp-gallery">
          <div class="pdp-main-img">
            <img src="${esc(mainImg)}" alt="${esc(product.name)}${selectedVariant ? ` — ${esc(selectedVariant.name)}` : ""}" id="pdp-main-image">
          </div>
          ${thumbsHtml}
        </div>

        <div class="pdp-info">
          ${cat ? `<a href="shop.html?category=${encodeURIComponent(cat.id)}" class="oval-label" style="width:fit-content">${esc(cat.name)}</a>` : ""}
          <h1 class="pdp-title">${esc(product.name)}</h1>
          <div class="pdp-price" aria-live="polite">${formatMoney(active.price)}</div>
          ${selectedVariant ? `<p class="field-hint">Selected option: <strong>${esc(selectedVariant.name)}</strong></p>` : ""}
          ${shortDesc ? `<p class="pdp-short-desc">${esc(shortDesc)}</p>` : ""}

          ${variantsHtml}

          <div class="pdp-actions-row">
            <div class="qty-control" aria-label="Quantity selector">
              <button type="button" id="qty-dec" aria-label="Decrease quantity">−</button>
              <span id="qty-val" aria-live="polite">${quantity}</span>
              <button type="button" id="qty-inc" aria-label="Increase quantity">+</button>
            </div>
            ${renderWishlistButton(product.id, "pdp-wishlist-inline")}
            <button type="button" class="btn btn-secondary pdp-share-btn" id="share-product-btn" aria-label="Share this product">
              ${UI_ICONS.share}<span>Share</span>
            </button>
          </div>

          <div class="pdp-buy-buttons">
            <button type="button" class="btn btn-secondary" id="add-to-cart-btn">
              ${UI_ICONS.bag}<span>Add to Cart</span>
            </button>
            <button type="button" class="btn btn-primary" id="buy-now-btn">Buy Now</button>
          </div>

          ${
            !state.user
              ? `<p class="field-hint">Tip: Sign in with Google to save items in your cart and wishlist across visits.</p>`
              : ""
          }

          ${
            fullDesc
              ? `<div class="pdp-full-desc">
                  <h2 style="font-size:var(--text-lg);margin-bottom:8px">Details</h2>
                  <div>${esc(fullDesc)}</div>
                </div>`
              : ""
          }
        </div>
      </div>
    `;

    root.querySelectorAll("[data-thumb]").forEach((btn) => {
      btn.onclick = () => {
        activeImgIdx = Number(btn.dataset.thumb);
        render();
      };
    });

    root.querySelectorAll("[data-variant-id]").forEach((btn) => {
      btn.onclick = () => {
        const vid = btn.dataset.variantId;
        selectedVariant = vid ? variants.find((v) => v.id === vid) || null : null;
        activeImgIdx = 0; // Reset gallery to the variant's primary image
        render();
      };
    });

    root.querySelector("#qty-dec").onclick = () => {
      if (quantity > 1) {
        quantity--;
        root.querySelector("#qty-val").textContent = String(quantity);
      }
    };
    root.querySelector("#qty-inc").onclick = () => {
      if (quantity < 99) {
        quantity++;
        root.querySelector("#qty-val").textContent = String(quantity);
      }
    };

    root.querySelector("#share-product-btn").onclick = async () => {
      const url = new URL("product.html", window.location.href);
      url.searchParams.set("id", productId);
      const text = `Hey, I found this cute and beautiful product: ${product.name} on Dua and Doodles ✨`;
      try {
        if (navigator.share) {
          await navigator.share({ title: product.name, text, url: url.href });
        } else {
          await navigator.clipboard.writeText(`${text}\n${url.href}`);
          showToast("Product link copied");
        }
      } catch (err) {
        if (err.name === "AbortError") return; // user closed the share menu
        showToast("Could not share. Please copy the link from the address bar.", "error");
        console.error(err);
      }
    };

    root.querySelector("#add-to-cart-btn").onclick = async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        await addToCart(product.id, selectedVariant?.id || null, quantity);
        btn.innerHTML = `${UI_ICONS.check}<span>Added to Cart</span>`;
        showToast(state.user ? "Added to your cart" : "Added to temporary cart (sign in to save)");
        setTimeout(() => {
          btn.innerHTML = `${UI_ICONS.bag}<span>Add to Cart</span>`;
        }, 1600);
      } catch (err) {
        showToast("Could not add to cart. Try again.", "error");
        console.error(err);
      } finally {
        btn.disabled = false;
      }
    };

    root.querySelector("#buy-now-btn").onclick = async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try {
        await addToCart(product.id, selectedVariant?.id || null, quantity);
        if (!state.user) {
          openLoginModal("Sign in with Google to continue to checkout. Your selected item will be saved automatically.", () => {
            window.location.href = "checkout.html";
          });
          return;
        }
        window.location.href = "checkout.html";
      } catch (err) {
        showToast("Could not proceed to checkout.", "error");
        console.error(err);
      } finally {
        btn.disabled = false;
      }
    };
  };

  render();

  // Approved reviews section
  if (reviewsRoot) {
    const fiveHeartsHtml = `<div class="review-hearts-row" aria-hidden="true">${Array.from({ length: 5 }).map(() => UI_ICONS.heartFilled).join("")}</div>`;
    if (!reviews.length) {
      reviewsRoot.innerHTML = `
        <div class="section-header">
          <span class="oval-label">customer reviews</span>
          <h2 class="section-title">Reviews</h2>
          ${fiveHeartsHtml}
        </div>
        <div class="empty-state">
          <p>No approved reviews yet. Customers who receive a delivered order can share a review from their Orders page.</p>
        </div>`;
    } else {
      const avg = reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length;
      reviewsRoot.innerHTML = `
        <div class="section-header">
          <span class="oval-label">customer reviews</span>
          <h2 class="section-title">Reviews (${reviews.length})</h2>
          ${fiveHeartsHtml}
          <p class="section-subtitle">Average rating: ${avg.toFixed(1)} out of 5</p>
        </div>
        <div class="reviews-grid">${reviews.map((r) => renderReviewCard(r)).join("")}</div>`;
    }
  }
}

initProduct();
