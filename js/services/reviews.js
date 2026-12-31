/**
 * Customer Reviews service:
 * - Only approved reviews (`status == "approved"` or `approved == true`) are shown publicly.
 * - Customers may submit a review ONLY after their order status reaches "Delivered".
 * - Optional photos: when provided, must be at least 2 photos.
 * - Newly submitted reviews start as pending moderation.
 */
import {
  db,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  serverTimestamp,
} from "../firebase.js";
import { state } from "../state.js";
import { IMAGE_LIMITS } from "../config.js";

function isReviewApproved(r) {
  return r.approved === true || String(r.status || "").toLowerCase() === "approved";
}

export async function loadApprovedReviews({ productId = null, max = 50 } = {}) {
  try {
    const col = collection(db, "reviews");
    const q = productId
      ? query(col, where("productId", "==", productId), where("status", "==", "approved"))
      : query(col, where("status", "==", "approved"));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter(isReviewApproved)
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
      .slice(0, max);
  } catch (err) {
    console.warn("[reviews.loadApprovedReviews]", err);
    return [];
  }
}

export async function loadCustomerReviews(uid) {
  if (!uid) return [];
  const q = query(collection(db, "reviews"), where("uid", "==", uid));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function submitReview({
  orderId,
  orderItemId,
  productId,
  productName,
  variantName = null,
  rating,
  comment = "",
  photos = [],
}) {
  if (!state.user) throw new Error("Please sign in to submit a review.");
  const numericRating = parseInt(rating, 10);
  if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
    throw new Error("Please choose a rating between 1 and 5 hearts.");
  }
  if (photos.length > 0 && photos.length < IMAGE_LIMITS.reviewPhotosMinIfProvided) {
    throw new Error(`Please add at least ${IMAGE_LIMITS.reviewPhotosMinIfProvided} photos, or remove the photo.`);
  }
  if (photos.length > IMAGE_LIMITS.reviewPhotosMax) {
    throw new Error(`You can upload up to ${IMAGE_LIMITS.reviewPhotosMax} review photos.`);
  }

  const authorName =
    state.profile?.fullName ||
    state.profile?.name ||
    state.user.displayName ||
    "Verified Customer";

  const payload = {
    uid: state.user.uid,
    customerName: authorName,
    orderId,
    orderItemId,
    productId,
    productName: productName || "",
    variantName: variantName || null,
    rating: numericRating,
    comment: String(comment || "").trim(),
    photos: photos.map((p) => ({
      url: p.secureUrl,
      secureUrl: p.secureUrl,
      publicId: p.publicId,
    })),
    status: "pending",
    approved: false,
    createdAt: serverTimestamp(),
  };

  const ref = await addDoc(collection(db, "reviews"), payload);
  return ref.id;
}
