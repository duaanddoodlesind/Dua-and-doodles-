/**
 * Shared site shell: Announcement Bar, Desktop & Mobile Header, Search Overlay,
 * Mobile Navigation Drawer, Google Auth & Profile Completion Modals, Photo Lightbox, Footer.
 */
import "./fx.js";
import { CATEGORIES, DEFAULT_STORE_NAME, DEFAULT_TAGLINE } from "../config.js";
import { state, subscribeState, getCartCount } from "../state.js";
import { esc, currentPageName, showToast, sanitizeWhatsAppNumber } from "../utils.js";
import { UI_ICONS } from "../../assets/category-icons.js";
import { loadSettings, getStoreName } from "../services/store.js";
import {
  initAuth,
  signInWithGoogle,
  logoutUser,
  isProfileComplete,
  loadProfileAndAddresses,
  saveCustomerProfile,
  saveAddress,
} from "../services/auth.js";
import { syncCartOnSignIn } from "../services/cart.js";
import { syncWishlistOnSignIn, toggleWishlistItem } from "../services/wishlist.js";

const NAV_LINKS = [
  { href: "index.html", label: "Home" },
  { href: "shop.html", label: "Shop" },
  { href: "collections.html", label: "Collections" },
  { href: "about.html", label: "About" },
];

let pendingAuthCallback = null;

function isNavActive(href) {
  const page = currentPageName();
  if (href === "index.html" && (page === "" || page === "index.html")) return true;
  if (href === "shop.html" && (page === "shop.html" || page === "product.html")) return true;
  if (href === "collections.html" && (page === "collections.html" || page === "collection.html")) return true;
  return page === href;
}

function renderHeaderHtml() {
  const navHtml = NAV_LINKS.map(
    (link) =>
      `<a href="${link.href}" ${isNavActive(link.href) ? 'aria-current="page"' : ""}>${esc(link.label)}</a>`
  ).join("");

  return `
  <a class="skip-link" href="#main-content">Skip to content</a>
  <div id="announcement-bar" class="announcement-bar" role="region" aria-label="Store announcement" hidden></div>
  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <div class="header-left">
        <button type="button" class="icon-btn mobile-menu-btn" id="open-menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="nav-drawer">
          ${UI_ICONS.menu}
        </button>
        <nav class="desktop-nav" aria-label="Main navigation">
          ${navHtml}
        </nav>
      </div>

      <a href="index.html" class="brand-link" aria-label="Dua and Doodles home">
        <img src="images/mascot.jpg" alt="" class="brand-avatar" width="44" height="44">
        <span class="brand-wordmark">
          <span class="brand-name" id="header-store-name">${esc(DEFAULT_STORE_NAME)}</span>
          <span class="brand-tagline">${esc(DEFAULT_TAGLINE)}</span>
        </span>
      </a>

      <div class="header-actions">
        <button type="button" class="icon-btn" id="toggle-search-btn" aria-label="Search products" aria-expanded="false" aria-controls="header-search-bar">
          ${UI_ICONS.search}
        </button>
        <a href="wishlist.html" class="icon-btn wishlist-header-link" aria-label="Wishlist">
          ${UI_ICONS.heart}
          <span class="header-badge" id="wishlist-badge" hidden>0</span>
        </a>
        <a href="cart.html" class="icon-btn" aria-label="Shopping cart">
          ${UI_ICONS.bag}
          <span class="header-badge" id="cart-badge" hidden>0</span>
        </a>
        <button type="button" class="account-trigger" id="account-header-btn" aria-label="Account">
          ${UI_ICONS.user}
          <span class="account-label" id="account-header-label">Sign in</span>
        </button>
      </div>
    </div>

    <div class="header-search-bar" id="header-search-bar">
      <div class="container">
        <form class="search-form-inline" action="shop.html" method="get" role="search">
          <label for="header-search-input" class="sr-only">Search stationery products</label>
          <input id="header-search-input" name="q" type="search" placeholder="Search journals, bookmarks, stickers, keychains, cards…">
          <button type="submit" class="btn btn-primary btn-sm">Search</button>
          <button type="button" class="icon-btn" id="close-search-btn" aria-label="Close search">${UI_ICONS.close}</button>
        </form>
      </div>
    </div>
  </header>

  <div class="drawer-backdrop" id="drawer-backdrop" aria-hidden="true"></div>
  <aside class="nav-drawer" id="nav-drawer" aria-label="Mobile navigation" aria-hidden="true">
    <div class="nav-drawer-head">
      <span class="brand-name">${esc(DEFAULT_STORE_NAME)}</span>
      <button type="button" class="icon-btn" id="close-menu-btn" aria-label="Close menu">${UI_ICONS.close}</button>
    </div>
    <nav class="nav-drawer-links" aria-label="Primary mobile links">
      ${NAV_LINKS.map((l) => `<a href="${l.href}" ${isNavActive(l.href) ? 'aria-current="page"' : ""}><span>${esc(l.label)}</span>${UI_ICONS.chevronRight}</a>`).join("")}
      <a href="wishlist.html"><span>Wishlist</span><span id="drawer-wish-count" class="field-hint"></span></a>
      <a href="cart.html"><span>Cart</span><span id="drawer-cart-count" class="field-hint"></span></a>
    </nav>
    <div class="nav-drawer-section-label">Shop Categories</div>
    <nav class="nav-drawer-links" aria-label="Product categories">
      ${CATEGORIES.map((c) => `<a href="shop.html?category=${encodeURIComponent(c.id)}"><span>${esc(c.name)}</span>${UI_ICONS.chevronRight}</a>`).join("")}
    </nav>
    <div class="nav-drawer-footer" id="drawer-auth-area">
      <button type="button" class="btn btn-primary btn-block" data-open-login>Sign in with Google</button>
    </div>
  </aside>`;
}

function renderFooterHtml() {
  const year = new Date().getFullYear();
  return `
  <footer class="site-footer" id="site-footer">
    <div class="container">
      <div class="footer-grid">
        <div>
          <div class="footer-brand-row">
            <img src="images/mascot.jpg" alt="Dua and Doodles" width="52" height="52" loading="lazy">
            <div>
              <div class="brand-name" id="footer-store-name">${esc(DEFAULT_STORE_NAME)}</div>
              <div class="footer-tagline">${esc(DEFAULT_TAGLINE)}</div>
            </div>
          </div>
          <p class="footer-desc" id="footer-store-desc">Thoughtful stationery and gifts — journals, planners, notebooks, bookmarks, stickers, keychains, and cards.</p>
          ${UI_ICONS.squiggle}
        </div>

        <div>
          <h3 class="footer-heading">Shop</h3>
          <ul class="footer-links">
            <li><a href="shop.html">All Products</a></li>
            ${CATEGORIES.map((c) => `<li><a href="shop.html?category=${encodeURIComponent(c.id)}">${esc(c.name)}</a></li>`).join("")}
          </ul>
        </div>

        <div>
          <h3 class="footer-heading">Explore</h3>
          <ul class="footer-links">
            <li><a href="collections.html">Collections</a></li>
            <li><a href="about.html">About Us</a></li>
            <li><a href="wishlist.html">Wishlist</a></li>
            <li><a href="orders.html">My Orders</a></li>
            <li><a href="account.html">Account</a></li>
          </ul>
        </div>

        <div>
          <h3 class="footer-heading">Contact & Policies</h3>
          <div class="footer-contact-list" id="footer-contact-list">
            <span>Reach out via WhatsApp or email once configured in store settings.</span>
          </div>
          <ul class="footer-links" style="margin-top:12px">
            <li><button type="button" data-policy-key="shippingPolicy" data-policy-title="Shipping Policy">Shipping Policy</button></li>
            <li><button type="button" data-policy-key="returnsPolicy" data-policy-title="Returns & Cancellations">Returns &amp; Cancellations</button></li>
            <li><button type="button" data-policy-key="privacyPolicy" data-policy-title="Privacy Policy">Privacy Policy</button></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <span>&copy; ${year} <span id="footer-copy-name">${esc(DEFAULT_STORE_NAME)}</span>. All rights reserved.</span>
        <span>Paper · Prayer · Purpose</span>
      </div>
    </div>
  </footer>`;
}

function renderModalsHtml() {
  return `
  <!-- Google Sign-In Modal -->
  <div class="modal-overlay" id="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title" hidden>
    <div class="modal-dialog">
      <div class="modal-head">
        <h2 id="auth-modal-title">Welcome to Dua and Doodles</h2>
        <button type="button" class="icon-btn" data-close-modal="auth-modal" aria-label="Close">${UI_ICONS.close}</button>
      </div>
      <div class="modal-body" style="display:grid;gap:14px;text-align:center">
        <img src="images/mascot.jpg" alt="" width="88" height="88" style="margin-inline:auto;border-radius:50%;border:1.5px solid var(--border-blush)">
        <p id="auth-modal-msg" style="font-size:var(--text-sm);color:var(--ink-secondary)">
          Sign in with Google to save your wishlist, keep your cart synced, manage delivery addresses, and place orders.
        </p>
        <button type="button" class="btn btn-primary btn-block" id="google-signin-btn">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path fill="#fff" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5c-.2 1.2-.9 2.2-2 2.9v2.4h3.2c1.9-1.7 3.1-4.3 3.1-7.2z"/>
            <path fill="#fceef2" d="M12 22c2.7 0 5-.9 6.7-2.5l-3.2-2.4c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H3v2.5C4.7 19.8 8.1 22 12 22z"/>
            <path fill="#f7d6df" d="M6.3 13.9c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.6H3C2.4 8.9 2 10.4 2 12s.4 3.1 1 4.4l3.3-2.5z"/>
            <path fill="#fff" d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.2 3 7.6l3.3 2.5C7.1 7.7 9.3 5.9 12 5.9z"/>
          </svg>
          Continue with Google
        </button>
        <p class="field-hint">Google Sign-In only — no passwords needed and no guest checkout.</p>
      </div>
    </div>
  </div>

  <!-- Profile Completion Modal (shown after first Google Sign-In) -->
  <div class="modal-overlay" id="profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title" hidden>
    <div class="modal-dialog">
      <div class="modal-head">
        <h2 id="profile-modal-title">Complete your profile</h2>
      </div>
      <div class="modal-body" id="profile-modal-body">
        <form id="profile-setup-form" style="display:grid;gap:12px">
          <p class="field-hint">Please share your name and mobile number so we can keep you updated on your orders.</p>
          <div class="field">
            <label for="setup-email">Email address (from Google)</label>
            <input id="setup-email" class="input" type="email" readonly>
          </div>
          <div class="field">
            <label for="setup-name">Full name <span class="req">*</span></label>
            <input id="setup-name" class="input" type="text" required minlength="2" autocomplete="name" placeholder="Your full name">
          </div>
          <div class="field">
            <label for="setup-mobile">Mobile number <span class="req">*</span></label>
            <input id="setup-mobile" class="input" type="tel" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" required autocomplete="tel-national" placeholder="10-digit mobile number">
          </div>
          <div id="profile-setup-error" class="field-error" hidden></div>
          <button type="submit" class="btn btn-primary btn-block" id="profile-setup-submit">Save &amp; continue</button>
        </form>
      </div>
    </div>
  </div>

  <!-- Policy / Info Modal -->
  <div class="modal-overlay" id="policy-modal" role="dialog" aria-modal="true" aria-labelledby="policy-modal-title" hidden>
    <div class="modal-dialog">
      <div class="modal-head">
        <h2 id="policy-modal-title">Store Policy</h2>
        <button type="button" class="icon-btn" data-close-modal="policy-modal" aria-label="Close">${UI_ICONS.close}</button>
      </div>
      <div class="modal-body">
        <p id="policy-modal-text" style="font-size:var(--text-sm);color:var(--ink-secondary);white-space:pre-line;line-height:1.7"></p>
      </div>
    </div>
  </div>

  <!-- Review Photo Lightbox -->
  <div class="modal-overlay" id="lightbox-modal" role="dialog" aria-modal="true" aria-label="Image preview" hidden>
    <div class="modal-dialog" style="max-width:680px;background:#1d0e0c;border-color:#1d0e0c">
      <div style="position:relative">
        <button type="button" class="icon-btn" data-close-modal="lightbox-modal" aria-label="Close preview" style="position:absolute;top:10px;right:10px;background:rgba(255,255,255,0.9);color:var(--ink)">${UI_ICONS.close}</button>
        <img id="lightbox-img" src="" alt="Preview" style="width:100%;max-height:80svh;object-fit:contain;display:block">
      </div>
    </div>
  </div>`;
}

export function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add("is-open"));
  document.body.style.overflow = "hidden";
}

export function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove("is-open");
  setTimeout(() => {
    el.hidden = true;
    if (!document.querySelector(".modal-overlay.is-open")) {
      document.body.style.overflow = "";
    }
  }, 190);
}

export function openLoginModal(message, onComplete = null) {
  pendingAuthCallback = onComplete;
  const msgEl = document.getElementById("auth-modal-msg");
  if (msgEl) {
    msgEl.textContent =
      message ||
      "Sign in with Google to save your wishlist, keep your cart synced, manage delivery addresses, and place orders.";
  }
  openModal("auth-modal");
}

function showOptionalAddressStep() {
  const body = document.getElementById("profile-modal-body");
  const title = document.getElementById("profile-modal-title");
  if (!body || !title) return;
  title.textContent = "Add primary address (optional)";
  body.innerHTML = `
    <form id="optional-addr-form" style="display:grid;gap:10px">
      <p class="field-hint">Save a delivery address now for faster checkout, or skip and add it later when ordering.</p>
      <div class="form-grid-2">
        <div class="field"><label for="oa-name">Recipient name <span class="req">*</span></label><input id="oa-name" class="input" required value="${esc(state.profile?.fullName || "")}"></div>
        <div class="field"><label for="oa-mobile">Mobile <span class="req">*</span></label><input id="oa-mobile" class="input" type="tel" maxlength="10" pattern="[6-9][0-9]{9}" required value="${esc(state.profile?.mobile || "")}"></div>
      </div>
      <div class="field"><label for="oa-house">House / flat / building <span class="req">*</span></label><input id="oa-house" class="input" required></div>
      <div class="field"><label for="oa-street">Street / area <span class="req">*</span></label><input id="oa-street" class="input" required></div>
      <div class="field"><label for="oa-landmark">Landmark (optional)</label><input id="oa-landmark" class="input"></div>
      <div class="form-grid-2">
        <div class="field"><label for="oa-city">City <span class="req">*</span></label><input id="oa-city" class="input" required></div>
        <div class="field"><label for="oa-state">State <span class="req">*</span></label><input id="oa-state" class="input" required></div>
      </div>
      <div class="form-grid-2">
        <div class="field"><label for="oa-pin">PIN code <span class="req">*</span></label><input id="oa-pin" class="input" inputmode="numeric" maxlength="6" pattern="[1-9][0-9]{5}" required></div>
        <div class="field"><label for="oa-country">Country</label><input id="oa-country" class="input" value="India" readonly></div>
      </div>
      <div id="oa-error" class="field-error" hidden></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <button type="submit" class="btn btn-primary" style="flex:1">Save address</button>
        <button type="button" class="btn btn-secondary" id="oa-skip-btn">Skip for now</button>
      </div>
    </form>`;

  document.getElementById("oa-skip-btn").onclick = () => {
    closeModal("profile-modal");
    if (pendingAuthCallback) {
      const cb = pendingAuthCallback;
      pendingAuthCallback = null;
      cb(state.user);
    }
  };

  document.getElementById("optional-addr-form").onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("oa-error");
    errEl.hidden = true;
    try {
      await saveAddress({
        recipientName: document.getElementById("oa-name").value,
        mobile: document.getElementById("oa-mobile").value,
        house: document.getElementById("oa-house").value,
        street: document.getElementById("oa-street").value,
        landmark: document.getElementById("oa-landmark").value,
        city: document.getElementById("oa-city").value,
        state: document.getElementById("oa-state").value,
        pin: document.getElementById("oa-pin").value,
        country: "India",
        isPrimary: true,
      });
      showToast("Primary address saved");
      closeModal("profile-modal");
      if (pendingAuthCallback) {
        const cb = pendingAuthCallback;
        pendingAuthCallback = null;
        cb(state.user);
      }
    } catch (err) {
      errEl.textContent = err.message || "Could not save address.";
      errEl.hidden = false;
    }
  };
}

function maybePromptProfileCompletion() {
  if (!state.user || isProfileComplete()) return false;
  const emailInput = document.getElementById("setup-email");
  const nameInput = document.getElementById("setup-name");
  const mobileInput = document.getElementById("setup-mobile");
  if (emailInput) emailInput.value = state.user.email || "";
  if (nameInput && !nameInput.value) nameInput.value = state.profile?.fullName || state.user.displayName || "";
  if (mobileInput && !mobileInput.value) mobileInput.value = state.profile?.mobile || "";
  openModal("profile-modal");
  return true;
}

function updateShellUI() {
  const s = state.settings || {};
  const storeName = getStoreName();

  // Announcement bar
  const bar = document.getElementById("announcement-bar");
  if (bar) {
    const text = String(s.announcement || s.announcementText || "").trim();
    if (text) {
      bar.textContent = text;
      bar.hidden = false;
      startAnnouncementMarquee(bar, text);
    } else {
      bar.hidden = true;
    }
  }

  // Store name updates
  ["header-store-name", "footer-store-name", "footer-copy-name"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = storeName;
  });

  // Footer description from settings if present
  const descEl = document.getElementById("footer-store-desc");
  if (descEl && s.footerTagline) descEl.textContent = s.footerTagline;

  // Footer contacts
  const contactEl = document.getElementById("footer-contact-list");
  if (contactEl) {
    const rows = [];
    const wa = sanitizeWhatsAppNumber(s.whatsappNumber || "");
    if (wa) {
      rows.push(
        `<a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">${UI_ICONS.phone}<span>WhatsApp: +${esc(wa)}</span></a>`
      );
    }
    if (s.email || s.contactEmail) {
      const email = String(s.email || s.contactEmail).trim();
      rows.push(`<a href="mailto:${esc(email)}">${UI_ICONS.mail}<span>${esc(email)}</span></a>`);
    }
    if (s.instagram || s.instagramUrl) {
      const ig = String(s.instagramUrl || s.instagram).trim();
      const igUrl = ig.startsWith("http") ? ig : `https://instagram.com/${ig.replace(/^@/, "")}`;
      rows.push(`<a href="${esc(igUrl)}" target="_blank" rel="noopener">${UI_ICONS.instagram}<span>${esc(s.instagramHandle || "Instagram")}</span></a>`);
    }
    contactEl.innerHTML = rows.length
      ? rows.join("")
      : `<span>Contact details are managed from store settings.</span>`;
  }

  // Badges
  const cartCount = getCartCount();
  const wishCount = state.wishlist.size;

  const cartBadge = document.getElementById("cart-badge");
  if (cartBadge) {
    cartBadge.textContent = cartCount > 99 ? "99+" : String(cartCount);
    cartBadge.hidden = cartCount === 0;
  }
  const wishBadge = document.getElementById("wishlist-badge");
  if (wishBadge) {
    wishBadge.textContent = wishCount > 99 ? "99+" : String(wishCount);
    wishBadge.hidden = wishCount === 0;
  }
  const dc = document.getElementById("drawer-cart-count");
  if (dc) dc.textContent = cartCount > 0 ? `${cartCount}` : "";
  const dw = document.getElementById("drawer-wish-count");
  if (dw) dw.textContent = wishCount > 0 ? `${wishCount}` : "";

  // Account button & drawer footer
  const acctBtn = document.getElementById("account-header-btn");
  const drawerAuth = document.getElementById("drawer-auth-area");
  if (acctBtn) {
    if (state.user) {
      const firstName = (state.profile?.fullName || state.user.displayName || "Account").split(" ")[0];
      const avatarHtml = state.user.photoURL
        ? `<img src="${esc(state.user.photoURL)}" alt="" class="account-avatar" referrerpolicy="no-referrer">`
        : UI_ICONS.user;
      acctBtn.innerHTML = `${avatarHtml}<span class="account-label">${esc(firstName)}</span>`;
      acctBtn.setAttribute("aria-label", `Account (${firstName})`);
    } else {
      acctBtn.innerHTML = `${UI_ICONS.user}<span class="account-label">Sign in</span>`;
      acctBtn.setAttribute("aria-label", "Sign in with Google");
    }
  }
  if (drawerAuth) {
    if (state.user) {
      drawerAuth.innerHTML = `
        <div style="display:grid;gap:8px">
          <a href="account.html" class="btn btn-secondary btn-block">My Account</a>
          <a href="orders.html" class="btn btn-blush btn-block">My Orders</a>
          <button type="button" class="btn btn-ghost btn-block btn-sm" id="drawer-logout-btn">Sign out</button>
        </div>`;
      const lo = document.getElementById("drawer-logout-btn");
      if (lo) lo.onclick = () => logoutUser().catch(() => {});
    } else {
      drawerAuth.innerHTML = `<button type="button" class="btn btn-primary btn-block" data-open-login>Sign in with Google</button>`;
    }
  }
}

function bindShellEvents() {
  // Sticky header shadow
  window.addEventListener(
    "scroll",
    () => {
      const header = document.getElementById("site-header");
      if (header) header.classList.toggle("is-scrolled", window.scrollY > 12);
    },
    { passive: true }
  );

  // Mobile nav drawer
  const drawer = document.getElementById("nav-drawer");
  const backdrop = document.getElementById("drawer-backdrop");
  const openBtn = document.getElementById("open-menu-btn");
  const closeBtn = document.getElementById("close-menu-btn");
  const setDrawer = (open) => {
    drawer?.classList.toggle("is-open", open);
    backdrop?.classList.toggle("is-open", open);
    drawer?.setAttribute("aria-hidden", String(!open));
    openBtn?.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
  };
  openBtn?.addEventListener("click", () => setDrawer(true));
  closeBtn?.addEventListener("click", () => setDrawer(false));
  backdrop?.addEventListener("click", () => setDrawer(false));

  // Header search toggle
  const searchBar = document.getElementById("header-search-bar");
  const searchToggle = document.getElementById("toggle-search-btn");
  const searchClose = document.getElementById("close-search-btn");
  const searchInput = document.getElementById("header-search-input");
  const setSearch = (open) => {
    searchBar?.classList.toggle("is-open", open);
    searchToggle?.setAttribute("aria-expanded", String(open));
    if (open) setTimeout(() => searchInput?.focus(), 60);
  };
  searchToggle?.addEventListener("click", () => setSearch(!searchBar?.classList.contains("is-open")));
  searchClose?.addEventListener("click", () => setSearch(false));

  // Header account button
  document.getElementById("account-header-btn")?.addEventListener("click", () => {
    if (state.user) window.location.href = "account.html";
    else openLoginModal();
  });

  // Google Sign-In button inside modal
  document.getElementById("google-signin-btn")?.addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const user = await signInWithGoogle();
      closeModal("auth-modal");
      if (user) {
        // Ensure profile, guest cart, and guest wishlist are synced before continuing
        await Promise.all([
          loadProfileAndAddresses(user.uid),
          syncCartOnSignIn(user),
          syncWishlistOnSignIn(user),
        ]).catch((syncErr) => console.error("[post sign-in sync]", syncErr));
        const needsProfile = maybePromptProfileCompletion();
        if (!needsProfile && pendingAuthCallback) {
          const cb = pendingAuthCallback;
          pendingAuthCallback = null;
          cb(user);
        }
      }
    } catch (err) {
      if (err?.code !== "auth/popup-closed-by-user") {
        showToast("Sign-in could not be completed. Please try again.", "error");
        console.error("[google sign-in]", err);
      }
    } finally {
      btn.disabled = false;
    }
  });

  // Profile setup form
  document.getElementById("profile-setup-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("profile-setup-error");
    const submitBtn = document.getElementById("profile-setup-submit");
    errEl.hidden = true;
    submitBtn.disabled = true;
    try {
      await saveCustomerProfile({
        fullName: document.getElementById("setup-name").value,
        mobile: document.getElementById("setup-mobile").value,
      });
      if (state.addresses.length === 0) {
        showOptionalAddressStep();
      } else {
        closeModal("profile-modal");
        if (pendingAuthCallback) {
          const cb = pendingAuthCallback;
          pendingAuthCallback = null;
          cb(state.user);
        }
      }
    } catch (err) {
      errEl.textContent = err.message || "Could not save profile.";
      errEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  });

  // Global delegated clicks (wishlist hearts, login triggers, modal closes, policies, lightbox)
  document.addEventListener("click", (e) => {
    const wishBtn = e.target.closest("[data-wishlist-btn]");
    if (wishBtn) {
      e.preventDefault();
      e.stopPropagation();
      toggleWishlistItem(wishBtn.dataset.wishlistBtn, wishBtn);
      return;
    }

    const loginBtn = e.target.closest("[data-open-login]");
    if (loginBtn) {
      e.preventDefault();
      setDrawer(false);
      openLoginModal();
      return;
    }

    const closeBtnEl = e.target.closest("[data-close-modal]");
    if (closeBtnEl) {
      closeModal(closeBtnEl.dataset.closeModal);
      return;
    }

    const overlay = e.target.classList?.contains("modal-overlay") ? e.target : null;
    if (overlay && overlay.id !== "profile-modal") {
      closeModal(overlay.id);
      return;
    }

    const policyBtn = e.target.closest("[data-policy-key]");
    if (policyBtn) {
      const key = policyBtn.dataset.policyKey;
      const title = policyBtn.dataset.policyTitle || "Store Policy";
      document.getElementById("policy-modal-title").textContent = title;
      const defaults = {
        shippingPolicy:
          "Shipping charges are displayed clearly at checkout before you place an order (default ₹100 unless updated in store settings). Orders are packed and shipped after manual UPI payment verification.",
        returnsPolicy:
          "For order cancellation or damage concerns, please contact us on WhatsApp with your Order ID right away.",
        privacyPolicy:
          "We use Google Sign-In and Cloud Firestore solely to manage your profile, saved addresses, wishlist, cart, orders, and reviews. We never store passwords or payment card details.",
      };
      document.getElementById("policy-modal-text").textContent =
        state.settings?.[key] || defaults[key] || "Policy details will be published in store settings.";
      openModal("policy-modal");
      return;
    }

    const lbBtn = e.target.closest("[data-lightbox-src]");
    if (lbBtn) {
      document.getElementById("lightbox-img").src = lbBtn.dataset.lightboxSrc;
      openModal("lightbox-modal");
    }
  });

  // Escape closes non-required modals & drawer
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (drawer?.classList.contains("is-open")) setDrawer(false);
    if (searchBar?.classList.contains("is-open")) setSearch(false);
    ["auth-modal", "policy-modal", "lightbox-modal"].forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.hidden) closeModal(id);
    });
  });
}

let bootPromise = null;

/**
 * Mounts shared header/footer/modals, initializes Firebase Auth & Firestore settings,
 * and ensures guest cart/wishlist merge seamlessly upon Google Sign-In.
 */
export function bootShell() {
  if (bootPromise) return bootPromise;

  const headerMount = document.getElementById("site-header-mount");
  const footerMount = document.getElementById("site-footer-mount");
  if (headerMount) headerMount.innerHTML = renderHeaderHtml();
  if (footerMount) footerMount.innerHTML = renderFooterHtml();

  const modalWrap = document.createElement("div");
  modalWrap.innerHTML = renderModalsHtml();
  document.body.appendChild(modalWrap);

  bindShellEvents();
  subscribeState(() => updateShellUI());

  bootPromise = (async () => {
    await Promise.all([
      loadSettings(),
      initAuth(async (user) => {
        await Promise.all([syncCartOnSignIn(user), syncWishlistOnSignIn(user)]);
      }),
    ]);
    updateShellUI();
    if (state.user && !isProfileComplete()) {
      // Allow browsing while clearly prompting first-time profile completion
      maybePromptProfileCompletion();
    }
  })();

  return bootPromise;
}

/** Scrolls the announcement in one line, at the same speed for short or long text. */
function startAnnouncementMarquee(bar, text) {
  const SPEED = 45; // pixels per second: bigger number = faster
  let lastWidth = 0;

  const build = () => {
    const track = document.createElement("div");
    track.className = "announcement-track";
    const group = document.createElement("div");
    group.className = "announcement-group";
    const item = document.createElement("span");
    item.textContent = text;
    group.append(item);
    track.append(group);
    bar.replaceChildren(track);
    bar.classList.add("is-marquee");

    // Repeat the text until it fills the screen, so no gap appears
    lastWidth = bar.clientWidth;
    const copies = Math.ceil(lastWidth / (item.offsetWidth || lastWidth || 1));
    for (let i = 0; i < copies; i++) {
      const copy = item.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      group.append(copy);
    }

    const second = group.cloneNode(true);
    second.setAttribute("aria-hidden", "true");
    track.append(second);
    track.style.animationDuration = `${group.offsetWidth / SPEED}s`;
  };

  build();
  document.fonts?.ready.then(build);
  window.addEventListener("resize", () => {
    if (bar.clientWidth !== lastWidth) build();
  });
}
