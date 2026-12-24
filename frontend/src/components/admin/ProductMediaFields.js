"use client";

import { useId, useRef, useState } from "react";
import { ImagePlus, Loader2, Star, Trash2, Video } from "@/components/icons";
import { uploadProductMedia } from "@/lib/adminUpload";
import { AdminField, AdminInput } from "@/components/admin/ui";
import { cn } from "@/lib/cn";

function isVideoUrl(url) {
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url || "");
}

export function ProductMediaFields({ images = [], videos = [], onChange, disabled = false }) {
  const imageInputId = useId();
  const videoInputId = useId();
  const imageRef = useRef(null);
  const videoRef = useRef(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function onPick(kind, event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;

    setError("");
    setBusy(kind);
    try {
      const uploaded = [];
      for (const file of files) {
        uploaded.push(await uploadProductMedia(file, kind));
      }
      if (kind === "image") onChange({ images: [...images, ...uploaded], videos });
      else onChange({ images, videos: [...videos, ...uploaded] });
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setBusy("");
    }
  }

  function removeImage(index) {
    onChange({ images: images.filter((_, i) => i !== index), videos });
  }

  function removeVideo(index) {
    onChange({ images, videos: videos.filter((_, i) => i !== index) });
  }

  /** Cover image is always images[0] — used on cards, cart, and gallery default. */
  function setCover(index) {
    if (index <= 0 || index >= images.length) return;
    const next = [...images];
    const [picked] = next.splice(index, 1);
    next.unshift(picked);
    onChange({ images: next, videos });
  }

  function setManualImageUrl(value) {
    const url = value.trim();
    if (!url) {
      onChange({ images: [], videos });
      return;
    }
    onChange({
      images: [{ url, alt: images[0]?.alt || "Product" }, ...images.slice(1)],
      videos,
    });
  }

  return (
    <div className="col-span-2 grid grid-cols-1 gap-4">
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Photos</p>
            <p className="text-[11px] text-slate-400">Tap “Set cover” on the image that should show on cards &amp; search.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={imageRef}
              id={imageInputId}
              type="file"
              accept="image/*,.avif,.heic,.heif,.jpg,.jpeg,.png,.webp,.gif,.bmp,.svg"
              multiple
              className="sr-only"
              disabled={disabled || Boolean(busy)}
              onChange={(event) => onPick("image", event)}
            />
            <label
              htmlFor={imageInputId}
              className={`inline-flex min-h-11 cursor-pointer lg:min-h-10 items-center gap-2 rounded-xl bg-indigo-600 px-3.5 text-sm font-semibold text-white ${
                disabled || busy ? "pointer-events-none opacity-60" : "hover:bg-indigo-500"
              }`}
            >
              {busy === "image" ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
              {busy === "image" ? "Uploading…" : "Upload photos"}
            </label>
          </div>
        </div>

        {images.length ? (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {images.map((item, index) => {
              const isCover = index === 0;
              return (
                <li
                  key={`${item.url}-${index}`}
                  className={cn(
                    "group relative overflow-hidden rounded-xl border bg-slate-50",
                    isCover ? "border-indigo-400 ring-2 ring-indigo-200" : "border-slate-200"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.url} alt={item.alt || ""} className="aspect-square w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    disabled={disabled || Boolean(busy)}
                    className="absolute right-1.5 top-1.5 grid h-10 w-10 place-items-center rounded-full bg-white/95 text-rose-600 lg:h-8 lg:w-8 shadow-sm"
                    aria-label="Remove photo"
                  >
                    <Trash2 size={14} />
                  </button>
                  {isCover ? (
                    <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                      <Star size={10} fill="currentColor" aria-hidden="true" />
                      Cover
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCover(index)}
                      disabled={disabled || Boolean(busy)}
                      className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 min-h-9 rounded-full bg-white/95 px-3 py-1 text-[11px] lg:min-h-0 lg:px-2 lg:text-[10px] font-bold uppercase tracking-wide text-slate-700 shadow-sm hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <Star size={10} aria-hidden="true" />
                      Set cover
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <button
            type="button"
            disabled={disabled || Boolean(busy)}
            onClick={() => imageRef.current?.click()}
            className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 text-sm text-slate-500 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <ImagePlus size={22} />
            Upload product photos (JPG, PNG, WebP, AVIF, …)
          </button>
        )}

        <AdminField label="Or paste cover image URL" className="mt-3">
          <AdminInput
            value={images[0]?.url || ""}
            onChange={(e) => setManualImageUrl(e.target.value)}
            placeholder="https://… or /art/my-toy.svg"
            disabled={disabled || Boolean(busy)}
          />
        </AdminField>
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Videos</p>
          <div className="flex flex-wrap gap-2">
            <input
              ref={videoRef}
              id={videoInputId}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v"
              multiple
              className="sr-only"
              disabled={disabled || Boolean(busy)}
              onChange={(event) => onPick("video", event)}
            />
            <label
              htmlFor={videoInputId}
              className={`inline-flex min-h-11 cursor-pointer lg:min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-800 ${
                disabled || busy ? "pointer-events-none opacity-60" : "hover:bg-slate-50"
              }`}
            >
              {busy === "video" ? <Loader2 size={16} className="animate-spin" /> : <Video size={16} />}
              {busy === "video" ? "Uploading…" : "Upload videos"}
            </label>
          </div>
        </div>

        {videos.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {videos.map((item, index) => (
              <li key={`${item.url}-${index}`} className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                {isVideoUrl(item.url) ? (
                  <video src={item.url} className="aspect-video w-full object-contain" controls preload="metadata" />
                ) : (
                  <a href={item.url} target="_blank" rel="noreferrer" className="block truncate px-3 py-4 text-sm text-white">
                    {item.url}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => removeVideo(index)}
                  disabled={disabled || Boolean(busy)}
                  className="absolute right-1.5 top-1.5 grid h-10 w-10 place-items-center rounded-full bg-white/95 text-rose-600 lg:h-8 lg:w-8 shadow-sm"
                  aria-label="Remove video"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <button
            type="button"
            disabled={disabled || Boolean(busy)}
            onClick={() => videoRef.current?.click()}
            className="flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 text-sm text-slate-500 transition hover:border-indigo-300 hover:bg-indigo-50/40"
          >
            <Video size={20} />
            Optional product videos (MP4 / WebM, under 100 MB)
          </button>
        )}
      </div>

      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      <p className="text-xs text-slate-500">
        Uploads go to Cloudflare R2. Photos (incl. AVIF) max 8 MB · videos max 100 MB.
      </p>
    </div>
  );
}
