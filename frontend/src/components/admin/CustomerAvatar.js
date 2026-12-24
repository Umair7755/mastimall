"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";

/**
 * A shopper's profile photo in the admin panel, else the first letter of their name.
 * `src` is the photo link the admin API gives (avatarUrl); if it fails to load we fall back to the letter.
 */
export function CustomerAvatar({ src, name, size = 36, className }) {
  const [failed, setFailed] = useState("");
  const letter = String(name || "").trim().charAt(0).toUpperCase();
  const box = { width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.4)) };

  if (src && failed !== src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(src)}
        style={box}
        className={cn("shrink-0 rounded-full bg-slate-100 object-cover ring-2 ring-white shadow-sm", className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={box}
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-bold ring-2 ring-white",
        letter ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-400",
        className
      )}
    >
      {letter || "?"}
    </span>
  );
}

/** Wraps a customer's photo / name so a click opens their full page in Admin → Users (plain text when unknown). */
export function CustomerLink({ id, className, children, title = "Open customer profile" }) {
  if (!id) return <span className={className}>{children}</span>;
  return (
    <Link
      href={`/admin/users/${id}`}
      title={title}
      className={cn("rounded-lg transition hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400", className)}
    >
      {children}
    </Link>
  );
}
