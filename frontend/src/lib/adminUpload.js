import { adminFetch } from "@/lib/admin";

/**
 * Ask the API for a signed R2 PUT URL, then upload the file from the browser.
 * @param {File} file
 * @param {"image" | "video"} kind
 */
export async function uploadProductMedia(file, kind = "image") {
  const signed = await adminFetch("/admin/uploads/sign", {
    method: "POST",
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type,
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
