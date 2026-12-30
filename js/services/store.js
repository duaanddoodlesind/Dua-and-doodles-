/**
 * Store data service — Cloud Firestore reads with lightweight in-memory caching.
 * Collection structure matches shared Admin Panel architecture.
 */
import {
  db,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "../firebase.js";
import { state, emitState } from "../state.js";
import { DEFAULT_SHIPPING_CHARGE, DEFAULT_STORE_NAME, DEFAULT_UPI_ID } from "../config.js";

let settingsPromise = null;
let productsPromise = null;

export async function loadSettings(force = false) {
  if (!force && settingsPromise && Object.keys(state.settings).length > 0) {
    return state.settings;
  }
  if (!force && settingsPromise) return settingsPromise;
  settingsPromise = (async () => {
    try {
      const snap = await getDoc(doc(db, "settings", "public"));
      state.settings = snap.exists() ? snap.data() || {} : {};
    } catch (err) {
      console.error("[store.loadSettings]", err);
      state.settings = state.settings || {};
    }
    emitState("settings");
    return state.settings;
  })();
  return settingsPromise;
}

export function getStoreName() {
  return String(state.settings?.storeName || DEFAULT_STORE_NAME).trim() || DEFAULT_STORE_NAME;
}

export function getShippingCharge() {
  const raw = state.settings?.shippingCharge;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : DEFAULT_SHIPPING_CHARGE;
}

export function getUpiId() {
  return String(state.settings?.upiId || DEFAULT_UPI_ID).trim() || DEFAULT_UPI_ID;
}

export function getPayeeName() {
  return String(state.settings?.upiPayeeName || state.settings?.storeName || DEFAULT_STORE_NAME).trim();
}

export async function loadPublishedProducts(force = false) {
  if (!force && state.productsLoaded) return state.products;
  if (!force && productsPromise) return productsPromise;
  productsPromise = (async () => {
    const q = query(collection(db, "products"), where("published", "==", true));
    const snap = await getDocs(q);
    state.products = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const orderA = Number(a.sortOrder ?? 9999);
        const orderB = Number(b.sortOrder ?? 9999);
        if (orderA !== orderB) return orderA - orderB;
        const tA = a.createdAt?.seconds || 0;
        const tB = b.createdAt?.seconds || 0;
        return tB - tA;
      });
    state.productsLoaded = true;
    emitState("products");
    return state.products;
  })().catch((err) => {
    productsPromise = null;
    throw err;
  });
  return productsPromise;
}

export async function getProductById(productId) {
  if (!productId) return null;
  if (state.productsLoaded) {
    const found = state.products.find((p) => p.id === productId);
    if (found) return found;
  }
  let snap;
  try {
    snap = await getDoc(doc(db, "products", productId));
  } catch (err) {
    // Rules deny reads of deleted or unpublished products: treat as unavailable.
    if (err?.code === "permission-denied") return null;
    throw err;
  }
  if (!snap.exists()) return null;
  const data = { id: snap.id, ...snap.data() };
  if (data.published !== true) return null;
  return data;
}

export async function loadProductVariants(productId, force = false) {
  if (!productId) return [];
  if (!force && state.variantsCache.has(productId)) {
    return state.variantsCache.get(productId);
  }
  const q = query(
    collection(db, "products", productId, "variants"),
    where("active", "==", true)
  );
  const snap = await getDocs(q);
  const variants = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => Number(a.sortOrder ?? 999) - Number(b.sortOrder ?? 999));
  state.variantsCache.set(productId, variants);
  return variants;
}

export async function loadBanners() {
  try {
    const snap = await getDocs(collection(db, "banners"));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((b) => b.active !== false && b.published !== false)
      .sort((a, b) => Number(a.sortOrder ?? 999) - Number(b.sortOrder ?? 999));
  } catch (err) {
    console.error("[store.loadBanners]", err);
    return [];
  }
}

export async function loadCollections() {
  try {
    const snap = await getDocs(collection(db, "collections"));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((c) => c.active !== false && c.published !== false)
      .sort((a, b) => Number(a.sortOrder ?? 999) - Number(b.sortOrder ?? 999));
  } catch (err) {
    console.error("[store.loadCollections]", err);
    return [];
  }
}

export async function getCollectionById(collectionId) {
  if (!collectionId) return null;
  const snap = await getDoc(doc(db, "collections", collectionId));
  if (!snap.exists()) return null;
  const data = { id: snap.id, ...snap.data() };
  if (data.active === false || data.published === false) return null;
  return data;
}

export function productBelongsToCollection(product, collectionId) {
  if (!product || !collectionId) return false;
  if (product.collectionId === collectionId) return true;
  if (Array.isArray(product.collectionIds) && product.collectionIds.includes(collectionId)) return true;
  if (Array.isArray(product.collections) && product.collections.includes(collectionId)) return true;
  return false;
}

export async function loadHighlights() {
  try {
    const snap = await getDocs(collection(db, "highlights"));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((h) => h.active !== false && h.published !== false)
      .sort((a, b) => Number(a.sortOrder ?? 999) - Number(b.sortOrder ?? 999));
  } catch (err) {
    console.error("[store.loadHighlights]", err);
    return [];
  }
}

export async function loadHighlightStories(highlightId) {
  if (!highlightId) return [];
  const snap = await getDocs(collection(db, "highlights", highlightId, "stories"));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((s) => s.active !== false)
    .sort((a, b) => Number(a.sortOrder ?? 999) - Number(b.sortOrder ?? 999));
}
