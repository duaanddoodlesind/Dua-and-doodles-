/**
 * Homepage controller — loads live Firestore content while honoring empty states cleanly
 * and keeping the Hero Banner flexible until final banner reference images are provided.
 */
import { CATEGORIES } from "../config.js";
import { state } from "../state.js";
import { esc, optimizeImageUrl, isSafeUrl } from "../utils.js";
import { CATEGORY_ICONS, UI_ICONS } from "../../assets/category-icons.js";
import { bootShell } from "../components/shell.js";
import { renderProductCard, renderSkeletonCards, renderReviewCard } from "../components/product-card.js";
import { openStoryViewer } from "../components/story-viewer.js";
import {
  loadPublishedProducts,
  loadBanners,
  loadCollections,
  loadHighlights,
  loadHighlightStories,
} from "../services/store.js";
import { loadApprovedReviews } from "../services/reviews.js";

function renderHero(banners) {
  const container = document.getElementById("hero-frame");
  if (!container) return;

  if (!banners.length) {
    // Authentic, restraint-first fallback using supplied brand artwork (no invented claims).
    container.innerHTML = `
      <div class="hero-brand-fallback paper-lines-blush">
        <div class="hero-brand-copy">
          <span class="oval-label">stationery &amp; gifts</span>
          <h1>Dua and Doodles</h1>
          <p class="hero-brand-tagline">Paper &bull; Prayer &bull; Purpose</p>
          <p style="font-size:var(--text-base);color:var(--ink-secondary);max-width:440px">
            Journals, planners, notebooks, bookmarks, sticker sheets, keychains, and cards crafted for mindful everyday moments.
          </p>
          <div class="hero-actions">
            <a href="shop.html" class="btn btn-primary">Shop All Products</a>
            <a href="collections.html" class="btn btn-secondary">Explore Collections</a>
          </div>
        </div>
        <div class="hero-brand-visual">
          <img src="images/logo.jpg" alt="Dua and Doodles brand logo" width="300" height="300">
        </div>
      </div>
    `;
    return;
  }

  let activeIdx = 0;
  let timer = null;

  const slidesHtml = banners
    .map((b, i) => {
      const desktopSrc = optimizeImageUrl(b.image || b.desktopImage || b.imageUrl, 1400);
      const mobileSrc = b.mobileImage ? optimizeImageUrl(b.mobileImage, 820) : desktopSrc;
      const hasOverlay = Boolean(b.title || b.heading || b.subtitle || b.ctaText);
      const href = isSafeUrl(b.link || b.ctaLink) ? (b.link || b.ctaLink) : "shop.html";
      const heading = b.title || b.heading || "";
      const subtitle = b.subtitle || b.description || "";
      const ctaText = b.ctaText || "";
      const tag = i === 0 ? "h1" : "h2";

      return `<div class="hero-slide ${i === 0 ? "is-active" : ""}" data-slide="${i}">
        <picture>
          <source media="(max-width: 600px)" srcset="${esc(mobileSrc)}">
          <img src="${esc(desktopSrc)}" alt="${esc(heading || b.alt || "Dua and Doodles banner")}" ${i === 0 ? 'fetchpriority="high"' : 'decoding="async"'}>
        </picture>
        ${
          hasOverlay
            ? `<div class="hero-slide-overlay">
                ${heading ? `<${tag}>${esc(heading)}</${tag}>` : ""}
                ${subtitle ? `<p>${esc(subtitle)}</p>` : ""}
                ${ctaText ? `<a href="${esc(href)}" class="btn btn-blush">${esc(ctaText)}</a>` : ""}
              </div>`
            : b.link
              ? `<a href="${esc(href)}" class="sr-only">${esc(b.alt || "View offer")}</a>`
              : ""
        }
      </div>`;
    })
    .join("");

  const dotsHtml =
    banners.length > 1
      ? `<div class="hero-dots" role="tablist" aria-label="Banner slides">${banners
          .map(
            (_, i) =>
              `<button type="button" class="hero-dot ${i === 0 ? "is-active" : ""}" data-dot="${i}" role="tab" aria-selected="${i === 0}" aria-label="Slide ${i + 1}"></button>`
          )
          .join("")}</div>`
      : "";

  container.innerHTML = `<div class="hero-slides">${slidesHtml}${dotsHtml}</div>`;

  if (banners.length > 1) {
    const showSlide = (idx) => {
      const prev = activeIdx;
      activeIdx = (idx + banners.length) % banners.length;
      container.querySelectorAll(".hero-slide").forEach((el, i) => el.classList.toggle("is-prev", i === prev && i !== activeIdx));
      container.querySelectorAll(".hero-slide").forEach((el, i) => el.classList.toggle("is-active", i === activeIdx));
      container.querySelectorAll(".hero-dot").forEach((el, i) => {
        el.classList.toggle("is-active", i === activeIdx);
        el.setAttribute("aria-selected", String(i === activeIdx));
      });
    };
    container.querySelectorAll(".hero-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        showSlide(Number(dot.dataset.dot));
        clearInterval(timer);
        timer = setInterval(() => showSlide(activeIdx + 1), 2500);
      });
    });
    let startX = null;
    container.ontouchstart = (e) => { startX = e.touches[0].clientX; clearInterval(timer); };
    container.ontouchend = (e) => {
      const dx = startX === null ? 0 : e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) showSlide(activeIdx + (dx < 0 ? 1 : -1));
      clearInterval(timer);
      timer = setInterval(() => showSlide(activeIdx + 1), 2500);
    };
    container.ontouchcancel = container.ontouchend;
    timer = setInterval(() => showSlide(activeIdx + 1), 2500);
  }
}

function renderCategories() {
  const grid = document.getElementById("category-grid");
  if (!grid) return;
  const customImages = state.settings?.categoryImages || {};
  grid.innerHTML = CATEGORIES.map((cat) => {
    const imgSrc = customImages[cat.id]
      ? optimizeImageUrl(customImages[cat.id], 500)
      : `images/categories/${cat.id}.png`;
    return `<a class="category-card" href="shop.html?category=${encodeURIComponent(cat.id)}">
      <img class="category-bg" src="${esc(imgSrc)}" alt="" aria-hidden="true" loading="lazy" decoding="async">
      <span class="category-name">${esc(cat.name)}</span>
    </a>`;
  }).join("");
}

function renderProductSection(sectionId, gridId, list) {
  const section = document.getElementById(sectionId);
  const grid = document.getElementById(gridId);
  if (!section || !grid) return;
  if (!list.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  grid.innerHTML = list.slice(0, 8).map(renderProductCard).join("");
}

function renderHighlights(highlights) {
  const section = document.getElementById("highlights-section");
  const row = document.getElementById("highlights-row");
  if (!section || !row) return;
  if (!highlights.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  row.innerHTML = highlights
    .map((h) => {
      const cover = optimizeImageUrl(h.coverImage || h.image, 180, "images/mascot.jpg");
      return `<button type="button" class="highlight-item" data-highlight-id="${esc(h.id)}">
        <span class="highlight-ring"><img src="${esc(cover)}" alt="${esc(h.title || "Highlight")}" loading="lazy"></span>
        <span class="highlight-title">${esc(h.title || "Story")}</span>
      </button>`;
    })
    .join("");

  row.querySelectorAll("[data-highlight-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const hl = highlights.find((x) => x.id === btn.dataset.highlightId);
      if (!hl) return;
      btn.disabled = true;
      try {
        const stories = await loadHighlightStories(hl.id);
        if (stories.length > 0) {
          openStoryViewer(hl, stories);
        }
      } finally {
        btn.disabled = false;
      }
    });
  });
}

function renderCollections(collections) {
  const section = document.getElementById("collections-section");
  const grid = document.getElementById("collections-grid");
  if (!section || !grid) return;
  if (!collections.length) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  grid.innerHTML = collections
    .slice(0, 6)
    .map((c) => {
      const img = optimizeImageUrl(c.coverImage || c.image, 640, "images/logo.jpg");
      return `<a class="collection-card" href="collection.html?id=${encodeURIComponent(c.id)}">
        <div class="collection-card-img"><img src="${esc(img)}" alt="${esc(c.title || c.name || "Collection")}" loading="lazy"></div>
        <div class="collection-card-body">
          <h3>${esc(c.title || c.name || "Collection")}</h3>
          ${c.description ? `<p>${esc(c.description)}</p>` : ""}
        </div>
      </a>`;
    })
    .join("");
}

function renderReviews(reviews) {
  const section = document.getElementById("reviews-section");
  const grid = document.getElementById("reviews-grid");
  const heartsEl = document.getElementById("home-review-hearts");
  if (!section || !grid) return;
  if (!reviews.length) {
    section.hidden = true;
    return;
  }
  if (heartsEl) {
    heartsEl.innerHTML = Array.from({ length: 5 }).map(() => UI_ICONS.heartFilled).join("");
  }
  section.hidden = false;
  grid.innerHTML = reviews.slice(0, 6).map((r) => renderReviewCard(r, { showProductLink: true })).join("");
}

function initJournalSlider() {
  const deck = document.getElementById("journal-deck");
  const slides = Array.from(document.querySelectorAll(".journal-slide"));
  const dots = Array.from(document.querySelectorAll(".journal-dot"));
  const prevBtn = document.getElementById("journal-prev");
  const nextBtn = document.getElementById("journal-next");
  if (!deck || slides.length < 3) return;

  let active = 0;
  let timer = null;
  const total = slides.length;

  const paint = (idx) => {
    active = (idx + total) % total;
    const prev = (active - 1 + total) % total;
    const next = (active + 1) % total;

    slides.forEach((el, i) => {
      el.classList.remove("is-active", "is-prev", "is-next");
      if (i === active) el.classList.add("is-active");
      else if (i === prev) el.classList.add("is-prev");
      else if (i === next) el.classList.add("is-next");
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === active);
      dot.setAttribute("aria-selected", String(i === active));
    });
  };

  const restartAuto = () => {
    clearInterval(timer);
    timer = setInterval(() => paint(active + 1), 5200);
  };

  slides.forEach((el, i) => {
    el.addEventListener("click", () => {
      paint(i === active ? active + 1 : i);
      restartAuto();
    });
  });

  dots.forEach((dot, i) => {
    dot.addEventListener("click", () => {
      paint(i);
      restartAuto();
    });
  });

  prevBtn?.addEventListener("click", () => { paint(active - 1); restartAuto(); });
  nextBtn?.addEventListener("click", () => { paint(active + 1); restartAuto(); });

  let startX = null;
  deck.addEventListener("touchstart", (e) => {
    startX = e.touches[0].clientX;
    clearInterval(timer);
  }, { passive: true });
  deck.addEventListener("touchend", (e) => {
    if (startX !== null) {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) paint(dx < 0 ? active + 1 : active - 1);
      startX = null;
    }
    restartAuto();
  }, { passive: true });

  deck.addEventListener("mouseenter", () => clearInterval(timer));
  deck.addEventListener("mouseleave", restartAuto);

  paint(0);
  restartAuto();
}

function renderBrandIntro() {
  const textEl = document.getElementById("brand-intro-text");
  if (!textEl) return;
  const custom = String(state.settings?.aboutText || state.settings?.brandIntro || "").trim();
  if (custom) {
    textEl.textContent = custom;
  }
}

async function initHome() {
  // Show subtle skeletons while loading featured row
  const featGrid = document.getElementById("featured-grid");
  if (featGrid) featGrid.innerHTML = renderSkeletonCards(4);

  initJournalSlider();

  await bootShell();
  renderCategories();
  renderBrandIntro();

  const [banners, products, collections, highlights, reviews] = await Promise.all([
    loadBanners(),
    loadPublishedProducts().catch((err) => {
      console.error("[home.products]", err);
      return [];
    }),
    loadCollections(),
    loadHighlights(),
    loadApprovedReviews({ max: 6 }),
  ]);

  renderHero(banners);
  renderHighlights(highlights);

  const featured = products.filter((p) => p.featured === true);
  const newArrivals = products.filter((p) => p.newArrival === true);
  const bestSellers = products.filter((p) => p.bestSeller === true);

  renderProductSection("featured-section", "featured-grid", featured);
  renderProductSection("new-arrivals-section", "new-arrivals-grid", newArrivals);
  renderProductSection("best-sellers-section", "best-sellers-grid", bestSellers);

  // If no products are marked in any flag yet, show latest published products so shop feels alive
  if (!featured.length && !newArrivals.length && !bestSellers.length) {
    const allEmpty = document.getElementById("featured-section");
    if (allEmpty && featGrid) {
      allEmpty.hidden = false;
      const titleEl = allEmpty.querySelector(".section-title");
      const labelEl = allEmpty.querySelector(".oval-label");
      if (labelEl) labelEl.textContent = "our stationery";
      if (titleEl) titleEl.textContent = "Latest Products";
      featGrid.innerHTML = products.length
        ? products.slice(0, 8).map(renderProductCard).join("")
        : `<div class="empty-state" style="grid-column:1/-1">
            <div class="empty-state-icon">${UI_ICONS.bag}</div>
            <h3>New stationery arriving soon</h3>
            <p>Published products added in the Admin Panel will appear here automatically.</p>
          </div>`;
    }
  }

  renderCollections(collections);
  renderReviews(reviews);
}

initHome();
