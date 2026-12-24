"use client";

import { useState } from "react";
import { UserRound } from "@/components/icons";
import { cn } from "@/lib/cn";

function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** Round profile photo, or the customer's initials when there is no photo. */
export function UserAvatar({ customer, size = 56, className }) {
  const [broken, setBroken] = useState("");
  const src = customer?.avatar && broken !== customer.avatar ? customer.avatar : "";
  const letters = initials(customer?.name);
  return (
    <span
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-sun via-[#ffb703] to-[#fb8500] font-display font-semibold text-ink ring-2 ring-white shadow-md",
        className
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setBroken(src)}
        />
      ) : letters ? (
        letters
      ) : (
        <UserRound style={{ width: size * 0.5, height: size * 0.5 }} aria-hidden="true" />
      )}
    </span>
  );
}
