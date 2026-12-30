/**
 * Authentication, Customer Profile, and Saved Addresses service.
 * Google Sign-In ONLY — no email/password, no anonymous accounts, no fake login.
 */
import {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from "../firebase.js";
import { state, emitState } from "../state.js";
import { cleanMobile, isValidIndianMobile, isValidPin } from "../utils.js";

const postAuthCallbacks = new Set();

export function onPostAuthSync(fn) {
  postAuthCallbacks.add(fn);
  return () => postAuthCallbacks.delete(fn);
}

let initialized = false;
let initPromise = null;

export function initAuth(onSignedInSync) {
  if (onSignedInSync) postAuthCallbacks.add(onSignedInSync);
  if (initialized) return initPromise;
  initialized = true;

  initPromise = new Promise((resolve) => {
    // Handle mobile redirect sign-in results gracefully if popup was blocked
    getRedirectResult(auth).catch((err) => {
      if (err?.code && err.code !== "auth/no-current-user") {
        console.warn("[auth.getRedirectResult]", err.code);
      }
    });

    onAuthStateChanged(auth, async (user) => {
      const previousUid = state.user?.uid || null;
      state.user = user || null;

      if (user) {
        try {
          await loadProfileAndAddresses(user.uid);
          for (const cb of postAuthCallbacks) {
            await cb(user);
          }
        } catch (err) {
          console.error("[auth sync error]", err);
        }
      } else if (previousUid) {
        // On logout, clear in-memory personal state while leaving Firestore intact.
        state.profile = null;
        state.addresses = [];
        state.cart = {};
        state.wishlist = new Set();
      } else {
        state.profile = null;
        state.addresses = [];
      }

      state.authReady = true;
      emitState("auth");
      resolve(user);
    });
  });

  return initPromise;
}

export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    if (err?.code === "auth/popup-blocked" || err?.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function logoutUser() {
  await signOut(auth);
}

export async function loadProfileAndAddresses(uid) {
  const [profileSnap, addrSnap] = await Promise.all([
    getDoc(doc(db, "users", uid)),
    getDocs(collection(db, "users", uid, "addresses")),
  ]);
  state.profile = profileSnap.exists() ? { id: profileSnap.id, ...profileSnap.data() } : null;
  state.addresses = addrSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => Number(!!b.isPrimary) - Number(!!a.isPrimary));
  emitState("profile");
  return { profile: state.profile, addresses: state.addresses };
}

export function isProfileComplete(profile = state.profile) {
  if (!profile) return false;
  const nameOk = Boolean(String(profile.fullName || profile.name || "").trim().length >= 2);
  const mobileOk = isValidIndianMobile(profile.mobile || "");
  return nameOk && mobileOk;
}

export async function saveCustomerProfile({ fullName, mobile }) {
  if (!state.user) throw new Error("Please sign in with Google first.");
  const trimmedName = String(fullName || "").trim();
  const normalizedMobile = cleanMobile(mobile);

  if (trimmedName.length < 2) {
    throw new Error("Please enter your full name.");
  }
  if (!isValidIndianMobile(normalizedMobile)) {
    throw new Error("Please enter a valid 10-digit Indian mobile number.");
  }

  const ref = doc(db, "users", state.user.uid);
  const payload = {
    uid: state.user.uid,
    fullName: trimmedName,
    name: trimmedName,
    mobile: normalizedMobile,
    email: state.user.email || "",
    photoURL: state.user.photoURL || "",
    profileCompleted: true,
    updatedAt: serverTimestamp(),
  };

  if (!state.profile) {
    payload.createdAt = serverTimestamp();
    payload.role = "customer";
  }

  await setDoc(ref, payload, { merge: true });
  state.profile = {
    ...(state.profile || {}),
    ...payload,
  };
  emitState("profile");
  return state.profile;
}

export function validateAddress(raw) {
  const addr = {
    recipientName: String(raw.recipientName || "").trim(),
    mobile: cleanMobile(raw.mobile),
    house: String(raw.house || "").trim(),
    street: String(raw.street || "").trim(),
    landmark: String(raw.landmark || "").trim(),
    city: String(raw.city || "").trim(),
    state: String(raw.state || "").trim(),
    pin: String(raw.pin || "").trim(),
    country: "India",
    isPrimary: Boolean(raw.isPrimary),
  };

  if (addr.recipientName.length < 2) throw new Error("Please enter recipient name.");
  if (!isValidIndianMobile(addr.mobile)) throw new Error("Please enter a valid 10-digit mobile number.");
  if (!addr.house) throw new Error("Please enter house, flat, or building.");
  if (!addr.street) throw new Error("Please enter street or area.");
  if (!addr.city) throw new Error("Please enter city.");
  if (!addr.state) throw new Error("Please enter state.");
  if (!isValidPin(addr.pin)) throw new Error("Please enter a valid 6-digit PIN code.");
  return addr;
}

export async function saveAddress(raw, addressId = null) {
  if (!state.user) throw new Error("Please sign in first.");
  const addr = validateAddress(raw);
  const colRef = collection(db, "users", state.user.uid, "addresses");

  // Make first address primary automatically
  if (state.addresses.length === 0) addr.isPrimary = true;

  let savedId = addressId;
  if (addr.isPrimary) {
    const batch = writeBatch(db);
    for (const existing of state.addresses) {
      if (existing.id !== addressId && existing.isPrimary) {
        batch.update(doc(colRef, existing.id), { isPrimary: false });
      }
    }
    if (addressId) {
      batch.set(doc(colRef, addressId), { ...addr, updatedAt: serverTimestamp() }, { merge: true });
    } else {
      const newRef = doc(colRef);
      savedId = newRef.id;
      batch.set(newRef, { ...addr, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    await batch.commit();
  } else if (addressId) {
    await updateDoc(doc(colRef, addressId), { ...addr, updatedAt: serverTimestamp() });
  } else {
    const ref = await addDoc(colRef, { ...addr, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    savedId = ref.id;
  }

  await loadProfileAndAddresses(state.user.uid);
  return savedId;
}

export async function deleteAddress(addressId) {
  if (!state.user || !addressId) return;
  const colRef = collection(db, "users", state.user.uid, "addresses");
  await deleteDoc(doc(colRef, addressId));
  await loadProfileAndAddresses(state.user.uid);
  // Promote another address if primary was deleted
  if (state.addresses.length > 0 && !state.addresses.some((a) => a.isPrimary)) {
    await setPrimaryAddress(state.addresses[0].id);
  }
}

export async function setPrimaryAddress(addressId) {
  if (!state.user || !addressId) return;
  const colRef = collection(db, "users", state.user.uid, "addresses");
  const batch = writeBatch(db);
  for (const a of state.addresses) {
    batch.update(doc(colRef, a.id), { isPrimary: a.id === addressId });
  }
  await batch.commit();
  await loadProfileAndAddresses(state.user.uid);
}
