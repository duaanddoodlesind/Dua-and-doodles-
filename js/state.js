/**
 * In-memory runtime state ONLY.
 * STRICT RULE: Never persist guest or business data in localStorage,
 * sessionStorage, IndexedDB, or custom cookies.
 */

export const state = {
  authReady: false,
  user: null,          // Firebase Auth User | null
  profile: null,       // Firestore users/{uid} doc | null
  addresses: [],       // Firestore users/{uid}/addresses docs
  settings: {},        // Firestore settings/public
  products: [],        // Published products loaded from Firestore
  productsLoaded: false,
  variantsCache: new Map(), // productId -> active sorted variants[]
  cart: {},            // { [cartKey]: { productId, variantId, qty } }
  wishlist: new Set(), // Set<productId>
  listeners: new Set(),
};

export function emitState(event = "change") {
  for (const fn of state.listeners) {
    try {
      fn(event, state);
    } catch (err) {
      console.error("[state listener]", err);
    }
  }
}

export function subscribeState(fn) {
  state.listeners.add(fn);
  return () => state.listeners.delete(fn);
}

export function getCartCount() {
  let total = 0;
  for (const item of Object.values(state.cart)) {
    total += Math.max(0, Number(item?.qty || 0));
  }
  return total;
}
