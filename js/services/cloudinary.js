/**
 * Cloudinary unsigned browser upload helper.
 * IMPORTANT: Never expose Cloudinary API secrets in frontend code.
 * Removing an image reference from Firestore does NOT delete the Cloudinary asset.
 */
import { CLOUDINARY_CONFIG } from "../config.js";

const inFlightUploads = new Set();

export function validateImageFile(file) {
  if (!file) return "No file selected.";
  const type = String(file.type || "").toLowerCase();
  const extOk = /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name || "");
  if (!CLOUDINARY_CONFIG.allowedTypes.includes(type) && !extOk) {
    return `"${file.name}" is not a supported image format (JPG, PNG, or WebP).`;
  }
  if (file.size > CLOUDINARY_CONFIG.maxFileBytes) {
    return `"${file.name}" is larger than 8 MB. Please choose a smaller photo.`;
  }
  return null;
}

export function uploadImageToCloudinary(file, { folder = "dua-and-doodles/reviews", onProgress } = {}) {
  const errMsg = validateImageFile(file);
  if (errMsg) return Promise.reject(new Error(errMsg));

  const dedupeKey = `${file.name}_${file.size}_${file.lastModified}`;
  if (inFlightUploads.has(dedupeKey)) {
    return Promise.reject(new Error(`"${file.name}" is already uploading.`));
  }
  inFlightUploads.add(dedupeKey);

  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_CONFIG.uploadPreset);
    if (folder) formData.append("folder", folder);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", CLOUDINARY_CONFIG.uploadEndpoint);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === "function") {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      inFlightUploads.delete(dedupeKey);
      try {
        const data = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
          resolve({
            secureUrl: data.secure_url,
            url: data.secure_url,
            publicId: data.public_id || "",
            width: data.width,
            height: data.height,
          });
        } else {
          reject(new Error(data?.error?.message || "Image upload failed. Please try again."));
        }
      } catch {
        reject(new Error("Image upload failed due to an unexpected response."));
      }
    };

    xhr.onerror = () => {
      inFlightUploads.delete(dedupeKey);
      reject(new Error("Network error while uploading photo. Check your connection and try again."));
    };

    xhr.send(formData);
  });
}
