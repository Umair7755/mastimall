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
