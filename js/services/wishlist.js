/**
 * Wishlist service with Shortbread-inspired heart interaction.
 * - Guest wishlist: transient JS memory ONLY (no localStorage/sessionStorage).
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

export async function syncWishlistOnSignIn(user) {
  if (!user) return;
  const colRef = collection(db, "wishlists", user.uid, "items");
  const snap = await getDocs(colRef);
  const savedIds = snap.docs.map((d) => d.id);
  const guestIds = Array.from(state.wishlist);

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
  }
  return nextActive;
}

export function isInWishlist(productId) {
  return state.wishlist.has(productId);
}
