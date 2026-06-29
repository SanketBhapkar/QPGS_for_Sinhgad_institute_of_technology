/**
 * useImageUpload — uploads an image to Cloudinary (FREE tier, no credit card)
 * and returns a permanent public CDN URL.
 *
 * Setup (one-time, ~2 minutes):
 *   1. Create free account at https://cloudinary.com
 *   2. Dashboard → Settings → Upload → Add upload preset → Unsigned → Save
 *   3. Add to your .env file:
 *        REACT_APP_CLOUDINARY_CLOUD_NAME=your_cloud_name
 *        REACT_APP_CLOUDINARY_UPLOAD_PRESET=your_preset_name
 *
 * Usage:
 *   const { uploadImage, uploading, progress, error } = useImageUpload();
 *   const url = await uploadImage(file);  // returns CDN URL string
 *
 * Free Tier limits (very generous for a college system):
 *   ✅ 25 GB storage
 *   ✅ 25 GB bandwidth/month
 *   ✅ No credit card required
 *   ✅ Images are permanent public URLs
 */

import { useState } from "react";

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB limit
const ALLOWED_TYPES  = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/svg+xml"];

// Read from .env — must be set before use
const CLOUD_NAME    = process.env.REACT_APP_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = process.env.REACT_APP_CLOUDINARY_UPLOAD_PRESET;

export function useImageUpload() {
  const [uploading, setUploading] = useState(false);
  const [progress,  setProgress]  = useState(0);
  const [error,     setError]     = useState(null);

  const uploadImage = (file) => new Promise((resolve, reject) => {
    setError(null);
    setProgress(0);

    // ── Config check ───────────────────────────────────────────────────────
    if (!CLOUD_NAME || !UPLOAD_PRESET) {
      const e = "Cloudinary is not configured. Please add REACT_APP_CLOUDINARY_CLOUD_NAME and REACT_APP_CLOUDINARY_UPLOAD_PRESET to your .env file.";
      setError(e); reject(new Error(e)); return;
    }

    // ── File validation ────────────────────────────────────────────────────
    if (!file) {
      const e = "No file selected.";
      setError(e); reject(new Error(e)); return;
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      const e = "Only image files (JPEG, PNG, GIF, WebP, SVG) are allowed.";
      setError(e); reject(new Error(e)); return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      const e = "Image must be smaller than 5 MB.";
      setError(e); reject(new Error(e)); return;
    }

    // ── Upload to Cloudinary via XHR (for progress tracking) ──────────────
    const formData = new FormData();
    formData.append("file",          file);
    formData.append("upload_preset", UPLOAD_PRESET);
    formData.append("folder",        "qpgs-questions"); // organise in a folder

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, true);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploading(false);
      if (xhr.status === 200) {
        const res = JSON.parse(xhr.responseText);
        setProgress(100);
        resolve(res.secure_url); // permanent HTTPS CDN URL
      } else {
        let msg = "Upload failed.";
        try { msg = JSON.parse(xhr.responseText)?.error?.message || msg; } catch {}
        setError(msg);
        reject(new Error(msg));
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      const e = "Network error during upload. Check your internet connection.";
      setError(e);
      reject(new Error(e));
    };

    setUploading(true);
    xhr.send(formData);
  });

  return { uploadImage, uploading, progress, error };
}
