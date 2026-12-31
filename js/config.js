/**
 * Dua and Doodles — Shared Configuration
 * Keep Firebase, Cloudinary, and EmailJS identifiers synchronized with Admin Panel.
 */

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBokrVtqY5Kpyr1Zx7Eq0RVNCaCS52gX9w",
  authDomain: "dua-and-doodles.firebaseapp.com",
  projectId: "dua-and-doodles",
  storageBucket: "dua-and-doodles.firebasestorage.app",
  messagingSenderId: "897015292369",
  appId: "1:897015292369:web:8aaa44482ffc9a4b4f40f0",
  measurementId: "G-MEZH1GXM66",
};

export const CLOUDINARY_CONFIG = {
  cloudName: "dyt6fwvw0",
  uploadEndpoint: "https://api.cloudinary.com/v1_1/dyt6fwvw0/image/upload",
  uploadPreset: "Wb_mobile_products",
  maxFileBytes: 8 * 1024 * 1024, // 8 MB per photo
  allowedTypes: ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"],
};

// Existing EmailJS browser-side integration identifiers (public key only; never add a private key).
export const EMAILJS_CONFIG = {
  serviceId: "service_t4fqk3k",
  adminNewOrderTemplateId: "template_fvayvfv",
  // Used by the Admin Panel ONLY after manual UPI payment verification.
  // Never invoked from the customer website at checkout.
  customerConfirmationTemplateId: "template_wgrpxwf",
  publicKey: "eGYLReEf8nP5k2z7w",
};

// Fallback UPI ID sourced from the existing project archive.
// Always overridden by Firestore settings/public.upiId when configured in Admin Panel.
export const DEFAULT_UPI_ID = "shifaimtiaz7869@okhdfcbank";
export const DEFAULT_SHIPPING_CHARGE = 100;
export const DEFAULT_STORE_NAME = "Dua and Doodles";
export const DEFAULT_TAGLINE = "Paper · Prayer · Purpose";

// Fixed primary categories (cannot be added/deleted dynamically by Admin Panel).
export const CATEGORIES = [
  { id: "journals-planners", name: "Journals & Planners", shortName: "Journals & Planners" },
  { id: "bookmarks", name: "Bookmarks", shortName: "Bookmarks" },
  { id: "notebooks-notepads", name: "Notebooks & Notepads", shortName: "Notebooks & Notepads" },
  { id: "sticker-sheets", name: "Sticker Sheets", shortName: "Sticker Sheets" },
  { id: "keychains", name: "Keychains", shortName: "Keychains" },
  { id: "cards", name: "Cards", shortName: "Cards" },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export const IMAGE_LIMITS = {
  productGalleryMax: 5,
  variantGalleryMax: 5,
  reviewPhotosMinIfProvided: 2,
  reviewPhotosMax: 5,
};

export const ORDER_STATUS_FLOW = ["Pending", "Confirmed", "Shipped", "Delivered"];
