/**
 * Cart service:
 * - Guest cart: persisted in browser localStorage so items survive reloads until sign-in.
 * - Signed-in cart: Cloud Firestore `carts/{uid}/items/{itemId}`.
 * - Merges guest cart items on Google Sign-In without duplicates.
 * - Always resolves live prices & variant replacements from Firestore.
 * - Zero stock tracking or out-of-stock restrictions.
 */
import {
  db,
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from "../firebase.js";
import { state, emitState } from "../state.js";
import { getProductById, loadProductVariants, getShippingCharge } from "./store.js";

const GUEST_CART_KEY = "dd_guest_cart_v1";

function sanitizeGuestCart(raw) {
  const clean = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return clean;
  for (const [key, item] of Object.entries(raw)) {
    if (!item || typeof item !== "object" || !item.productId) continue;
    const productId = String(item.productId).trim();
    if (!productId) continue;
    const variantId = item.variantId ? String(item.variantId).trim() : null;
    const qty = Math.max(1, Math.min(99, parseInt(item.qty ?? item.quantity ?? 1, 10) || 1));
    clean[key] = { productId, variantId, qty };
  }
  return clean;
}

function readGuestCart() {
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return {};
    return sanitizeGuestCart(JSON.parse(raw));
  } catch {
    return {};
  }
}

function writeGuestCart(cartObj) {
  try {
    const clean = sanitizeGuestCart(cartObj);
    if (Object.keys(clean).length === 0) {
      window.localStorage.removeItem(GUEST_CART_KEY);
    } else {
      window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota/privacy-mode errors; in-memory cart still works.
  }
}

function clearGuestCart() {
  try {
    window.localStorage.removeItem(GUEST_CART_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

// Hydrate guest cart on page load before auth resolves (empty once signed in & merged).
if (!state.user && Object.keys(state.cart).length === 0) {
  state.cart = readGuestCart();
}

export function makeCartKey(productId, variantId = null) {
  return `${productId}_${variantId || "base"}`;
}

export async function syncCartOnSignIn(user) {
  if (!user) return;
  const colRef = collection(db, "carts", user.uid, "items");
  const snap = await getDocs(colRef);

  const guestEntries = { ...readGuestCart(), ...state.cart };
  const merged = {};

  for (const d of snap.docs) {
    const data = d.data() || {};
    const qty = Math.max(1, Number(data.qty ?? data.quantity ?? 1));
    merged[d.id] = {
      productId: data.productId,
      variantId: data.variantId || null,
      qty,
    };
  }

  const batch = writeBatch(db);
  let hasWrites = false;

  for (const [key, guestItem] of Object.entries(guestEntries)) {
    if (!guestItem?.productId) continue;
    const gQty = Math.max(1, Number(guestItem.qty || 1));
    if (merged[key]) {
      merged[key].qty = Math.max(merged[key].qty, gQty);
    } else {
      merged[key] = {
        productId: guestItem.productId,
        variantId: guestItem.variantId || null,
        qty: gQty,
      };
    }
    batch.set(
      doc(colRef, key),
      {
        productId: merged[key].productId,
        variantId: merged[key].variantId || null,
        qty: merged[key].qty,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    hasWrites = true;
  }

  if (hasWrites) await batch.commit();
  clearGuestCart();
  state.cart = merged;
  emitState("cart");
}

async function persistItem(key) {
  emitState("cart");
  if (!state.user) {
    writeGuestCart(state.cart);
    return;
  }
  const ref = doc(db, "carts", state.user.uid, "items", key);
  const item = state.cart[key];
  if (item) {
    await setDoc(ref, {
      productId: item.productId,
      variantId: item.variantId || null,
      qty: Math.max(1, Number(item.qty || 1)),
      updatedAt: serverTimestamp(),
    });
  } else {
    await deleteDoc(ref);
  }
}

export async function addToCart(productId, variantId = null, quantity = 1) {
  const qty = Math.max(1, Math.min(99, parseInt(quantity, 10) || 1));
  const key = makeCartKey(productId, variantId);
  const currentQty = Number(state.cart[key]?.qty || 0);
  state.cart[key] = {
    productId,
    variantId: variantId || null,
    qty: Math.min(99, currentQty + qty),
  };
  await persistItem(key);
  return key;
}

export async function updateCartItemQty(key, newQty) {
  if (!state.cart[key]) return;
  const qty = parseInt(newQty, 10);
  if (!Number.isFinite(qty) || qty < 1) {
    delete state.cart[key];
  } else {
    state.cart[key].qty = Math.min(99, qty);
  }
  await persistItem(key);
}

export async function removeCartItem(key) {
  if (!state.cart[key]) return;
  delete state.cart[key];
  await persistItem(key);
}

export async function clearCart() {
  const keys = Object.keys(state.cart);
  state.cart = {};
  clearGuestCart();
  emitState("cart");
  if (!state.user || keys.length === 0) return;
  const batch = writeBatch(db);
  for (const key of keys) {
    batch.delete(doc(db, "carts", state.user.uid, "items", key));
  }
  await batch.commit();
}

/**
 * Resolves live Firestore product & variant details for every item in cart.
 * Variants completely REPLACE the base product price and primary image.
 */
export async function resolveCartLines({ forceRefresh = false } = {}) {
  const entries = Object.entries(state.cart);
  const lines = [];
  const removedNames = [];

  for (const [key, entry] of entries) {
    if (!entry?.productId) continue;
    const product = await getProductById(entry.productId);
    if (!product) {
      removedNames.push("an unavailable item");
      continue;
    }

    let variant = null;
    if (entry.variantId) {
      const variants = await loadProductVariants(product.id, forceRefresh);
      variant = variants.find((v) => v.id === entry.variantId) || null;
      if (!variant) {
        removedNames.push(`${product.name} (selected option unavailable)`);
        continue;
      }
    }

    const activeData = variant || product;
    const unitPrice = Number(activeData.price);
    if (!Number.isFinite(unitPrice) || unitPrice < 0) continue;

    const image =
      (Array.isArray(activeData.images) && activeData.images[0]) ||
      (Array.isArray(product.images) && product.images[0]) ||
      null;

    const qty = Math.max(1, Number(entry.qty || 1));

    lines.push({
      key,
      productId: product.id,
      variantId: variant ? variant.id : null,
      name: product.name,
      variantName: variant ? variant.name : null,
      price: unitPrice,
      qty,
      lineTotal: unitPrice * qty,
      image,
    });
  }

  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const shipping = lines.length > 0 ? getShippingCharge() : 0;
  const total = subtotal + shipping;

  return { lines, subtotal, shipping, total, removedNames };
}
