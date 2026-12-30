/**
 * Shared utility helpers — escaping, formatting, Cloudinary optimization, validation, toasts.
 */

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      case "'": return "&#39;";
      default: return ch;
    }
  });
}

export function formatMoney(amount) {
  const n = Number(amount || 0);
  if (!Number.isFinite(n)) return "₹0";
  const hasDecimals = Math.abs(n % 1) > 0.001;
  return "₹" + n.toLocaleString("en-IN", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
}

/**
 * Safely extracts an image URL from a Firestore image entry
 * (which may be a plain string or { url, secureUrl, secure_url, publicId }).
 */
export function rawImageUrl(img, fallback = "images/logo.jpg") {
  if (!img) return fallback;
  if (typeof img === "string") {
    const trimmed = img.trim();
    return isSafeUrl(trimmed) ? trimmed : fallback;
  }
  const candidate = img.secureUrl || img.secure_url || img.url || "";
  return isSafeUrl(candidate) ? candidate : fallback;
}

export function isSafeUrl(url) {
  if (!url || typeof url !== "string") return false;
  if (url.startsWith("/") || url.startsWith("images/") || url.startsWith("./")) return true;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Optimizes Cloudinary delivery URLs with automatic format, quality, and width.
 * Leaves non-Cloudinary URLs untouched.
 */
export function optimizeImageUrl(img, width = 600, fallback = "images/logo.jpg") {
  const url = rawImageUrl(img, fallback);
  if (url.includes("res.cloudinary.com") && url.includes("/image/upload/")) {
    const [prefix, rest] = url.split("/image/upload/");
    if (!rest.startsWith("f_auto") && !rest.startsWith("q_auto")) {
      return `${prefix}/image/upload/f_auto,q_auto,w_${Math.round(width)},c_limit/${rest}`;
    }
  }
  return url;
}

export function formatDate(value) {
  if (!value) return "—";
  let d = null;
  if (typeof value?.toDate === "function") d = value.toDate();
  else if (typeof value?.seconds === "number") d = new Date(value.seconds * 1000);
  else if (value instanceof Date) d = value;
  else {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) d = parsed;
  }
  if (!d) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function getParam(name) {
  return new URLSearchParams(window.location.search).get(name) || "";
}

export function debounce(fn, wait = 180) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function isValidIndianMobile(mobile) {
  const clean = String(mobile ?? "").replace(/\D/g, "");
  return /^[6-9][0-9]{9}$/.test(clean);
}

export function cleanMobile(mobile) {
  const digits = String(mobile ?? "").replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
}

export function isValidPin(pin) {
  return /^[1-9][0-9]{5}$/.test(String(pin ?? "").trim());
}

export function statusBadgeClass(status) {
  const s = String(status || "").toLowerCase();
  if (s.includes("delivered") || s === "verified" || s === "paid") return "status-badge--delivered";
  if (s.includes("shipped")) return "status-badge--shipped";
  if (s.includes("confirm")) return "status-badge--confirmed";
  if (s.includes("cancel") || s.includes("reject") || s.includes("fail")) return "status-badge--cancelled";
  return "status-badge--pending";
}

export function formatPaymentStatus(status) {
  const s = String(status || "pending_verification").toLowerCase();
  const map = {
    pending_verification: "Pending Verification",
    pending: "Pending Verification",
    paid: "Payment Verified",
    verified: "Payment Verified",
    confirmed: "Payment Verified",
    rejected: "Payment Rejected",
    cancelled: "Cancelled",
    failed: "Verification Failed",
    refunded: "Refunded",
  };
  return map[s] || String(status).replace(/_/g, " ");
}

/**
 * Lightweight toast ONLY for meaningful errors or confirmations (never for wishlist).
 */
export function showToast(message, type = "default", duration = 2800) {
  let region = document.getElementById("toast-region");
  if (!region) {
    region = document.createElement("div");
    region.id = "toast-region";
    region.className = "toast-region";
    region.setAttribute("aria-live", "polite");
    document.body.appendChild(region);
  }
  const el = document.createElement("div");
  el.className = `toast ${type === "error" ? "toast--error" : ""}`;
  el.textContent = message;
  region.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 180ms ease";
    setTimeout(() => el.remove(), 200);
  }, duration);
}

export function sanitizeWhatsAppNumber(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  // If 10-digit Indian number entered without country code, prefix 91
  return digits.length === 10 ? `91${digits}` : digits;
}

export function currentPageName() {
  const path = window.location.pathname;
  const file = path.split("/").pop() || "index.html";
  return file.toLowerCase();
}
