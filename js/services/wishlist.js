/**
 * Wishlist service with Shortbread-inspired heart interaction.
 * - Guest wishlist: persisted in browser localStorage so items survive reloads until sign-in.
 * - Signed-in wishlist: Cloud Firestore `wishlists/{uid}/items/{productId}`.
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

const GUEST_WISHLIST_KEY = "dd_guest_wishlist_v1";

function readGuestWishlist() {
  try {
    const raw = window.localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.map((id) => String(id || "").trim()).filter(Boolean)));
  } catch {
    return [];
  }
}

function writeGuestWishlist(items) {
  try {
    const arr = Array.from(new Set(Array.from(items || []).map((id) => String(id || "").trim()).filter(Boolean)));
    if (arr.length === 0) {
      window.localStorage.removeItem(GUEST_WISHLIST_KEY);
    } else {
      window.localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(arr));
    }
  } catch {
    // Ignore storage quota/privacy-mode errors; in-memory wishlist still works.
  }
}

function clearGuestWishlist() {
  try {
    window.localStorage.removeItem(GUEST_WISHLIST_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

// Hydrate guest wishlist on page load before auth resolves (empty once signed in & merged).
if (!state.user && state.wishlist.size === 0) {
  state.wishlist = new Set(readGuestWishlist());
}

export async function syncWishlistOnSignIn(user) {
  if (!user) return;
  const colRef = collection(db, "wishlists", user.uid, "items");
  const snap = await getDocs(colRef);
  const savedIds = snap.docs.map((d) => d.id);
  const guestIds = Array.from(new Set([...readGuestWishlist(), ...Array.from(state.wishlist)]));

  const batch = writeBatch(db);
  let hasWrites = false;
  for (const pid of guestIds) {
    if (!savedIds.includes(pid)) {
      batch.set(doc(colRef, pid), {
        productId: pid,
        createdAt: serverTimestamp(),
      });
      hasWrites = true;
    }
  }
  if (hasWrites) await batch.commit();

  clearGuestWishlist();
  state.wishlist = new Set([...savedIds, ...guestIds]);
  emitState("wishlist");
}

export async function toggleWishlistItem(productId, buttonEl = null) {
  if (!productId) return false;
  const nextActive = !state.wishlist.has(productId);

  if (nextActive) state.wishlist.add(productId);
  else state.wishlist.delete(productId);

  // Sync all matching heart buttons on the page instantaneously
  const buttons = document.querySelectorAll(`[data-wishlist-btn="${CSS.escape(productId)}"]`);
  buttons.forEach((btn) => {
    btn.classList.toggle("is-active", nextActive);
    btn.setAttribute("aria-pressed", String(nextActive));
    btn.setAttribute("aria-label", nextActive ? "Remove from wishlist" : "Add to wishlist");
  });

  // Shortbread-inspired brief subtle animation on the clicked button only (no popup/modal!)
  if (buttonEl) {
    buttonEl.classList.remove("adding-wishlist");
    void buttonEl.offsetWidth;
    buttonEl.classList.add("adding-wishlist");
    setTimeout(() => buttonEl.classList.remove("adding-wishlist"), 240);
  }

  emitState("wishlist");

  if (state.user) {
    const ref = doc(db, "wishlists", state.user.uid, "items", productId);
    try {
      if (nextActive) {
        await setDoc(ref, { productId, createdAt: serverTimestamp() });
      } else {
        await deleteDoc(ref);
      }
    } catch (err) {
      console.error("[wishlist.toggle]", err);
    }
  } else {
    writeGuestWishlist(state.wishlist);
  }
  return nextActive;
}

export function isInWishlist(productId) {
  return state.wishlist.has(productId);
}
