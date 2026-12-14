import { adminFetch } from "@/lib/admin";

/**
 * Ask the API for a signed R2 PUT URL, then upload the file from the browser.
 * @param {File} file
 * @param {"image" | "video"} kind
 */
function guessContentType(file, kind) {
  if (file?.type && file.type !== "application/octet-stream") return file.type;
  const ext = String(file?.name || "")
    .split(".")
    .pop()
    ?.toLowerCase();
  const images = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    avif: "image/avif",
    heic: "image/heic",
    heif: "image/heif",
    bmp: "image/bmp",
    svg: "image/svg+xml",
  };
  const videos = {
    mp4: "video/mp4",
    webm: "video/webm",
    mov: "video/quicktime",
    m4v: "video/x-m4v",
    ogv: "video/ogg",
  };
  return (kind === "video" ? videos[ext] : images[ext]) || file?.type || "";
}

export async function uploadProductMedia(file, kind = "image") {
  const contentType = guessContentType(file, kind);
  const signed = await adminFetch("/admin/uploads/sign", {
    method: "POST",
    body: JSON.stringify({
      filename: file.name,
      contentType,
      kind,
      size: file.size,
    }),
  });

  const response = await fetch(signed.uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": signed.contentType || file.type,
    },
    body: file,
  });

  if (!response.ok) {
    throw new Error(
      kind === "video"
        ? "Could not upload that video. Check R2 CORS settings and try again."
        : "Could not upload that image. Check R2 CORS settings and try again."
    );
  }

  return {
    url: signed.publicUrl,
    alt: file.name.replace(/\.[^.]+$/, "").slice(0, 80),
  };
}

/** Shrink a phone photo before upload: faster on mobile data, and never over the 8 MB limit. */
async function shrinkPhoto(file, maxSide = 1800, name = "photo.jpg") {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (blob) return new File([blob], name, { type: "image/jpeg" });
  } catch {
    /* this browser cannot read the format (e.g. HEIC): upload the original */
  }
  return file;
}

/** Store artwork (banners, category pictures): shrunk first so the shop stays fast on mobile data. */
export async function uploadStoreImage(file, maxSide) {
  const { url } = await uploadProductMedia(await shrinkPhoto(file, maxSide, "store-image.jpg"), "image");
  return url;
}

export async function uploadVendorCard(file) {
  const { url } = await uploadProductMedia(await shrinkPhoto(file, 1800, "visiting-card.jpg"), "image");
  return { url };
}
