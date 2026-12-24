"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight, House } from "@/components/icons";
import { useCrumbLabel } from "@/lib/adminCrumbs";
import { FINANCE_PATH, financeTabFrom } from "@/components/admin/money/financeTabs";
import { cn } from "@/lib/cn";

/** Detail screens under a list: what the part after the list's address is called. */
const DETAIL = {
  "/admin/products": (rest, name, base) => {
    if (rest[0] === "new") return [{ label: "Add product" }];
    const product = { label: name || "Product", href: `${base}/${rest[0]}` };
    return rest[1] === "vendors" ? [product, { label: "Vendors" }] : [product];
  },
  "/admin/users": (rest, name, base) => [{ label: name || "Customer", href: `${base}/${rest[0]}` }],
  "/admin/visitors": (rest, name, base) => [{ label: name || "Visitor", href: `${base}/${rest[0]}` }],
};

function quickMatch(link, pathname, searchParams) {
  const [path, query = ""] = link.href.split("?");
  if (pathname !== path) return false;
  return [...new URLSearchParams(query).entries()].every(([key, value]) => searchParams?.get(key) === value);
}

function titleCase(segment) {
  const text = decodeURIComponent(segment).replace(/[-_]+/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Dashboard › Section › Screen › Record, built from the sidebar's own groups so names always match.
 * Every step but the last is a link.
 */
export function buildTrail(pathname, searchParams, sections, name) {
  const home = { label: "Dashboard", href: "/admin", home: true };
  if (!pathname || pathname === "/admin" || pathname === "/admin/") return [home];

  // The sidebar entry that owns this address (longest match wins, so /admin/products/… finds Products).
  let found = null;
  for (const section of sections) {
    for (const item of section.items) {
      if (!item?.href) continue;
      const path = item.href.split("?")[0];
      if (item.tab) {
        if (pathname === FINANCE_PATH && financeTabFrom(searchParams) === item.tab) found = { section, item, path };
        continue;
      }
      if (path === "/admin") continue;
      const match = pathname === path || pathname.startsWith(`${path}/`);
      if (match && (!found || path.length > found.path.length)) found = { section, item, path };
    }
  }

  if (!found) {
    const parts = pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean);
    return [home, ...parts.map((part, index) => ({ label: titleCase(part), href: `/admin/${parts.slice(0, index + 1).join("/")}` }))];
  }

  const { section, item, path } = found;
  const trail = [home];
  if (section.label) trail.push({ label: section.label, href: section.items[0].href });

  const quick = (section.quick || []).find((q) => quickMatch(q, pathname, searchParams));
  if (quick) {
    trail.push({ label: quick.label, href: quick.href });
  } else if (!(section.label && section.items.length === 1)) {
    trail.push({ label: item.label, href: item.href });
  }

  const rest = pathname.slice(path.length).split("/").filter(Boolean);
  if (rest.length) {
    const detail = DETAIL[path];
    trail.push(...(detail ? detail(rest, name, path) : rest.map((part) => ({ label: titleCase(part) }))));
  }
  return trail;
}

function Separator({ className }) {
  return (
    <li aria-hidden="true" className={cn("shrink-0 text-slate-300", className)}>
      <ChevronRight size={14} />
    </li>
  );
}

/**
 * The admin breadcrumb. On phones a long trail folds its middle steps into "…" (tap to show them).
 */
export function AdminBreadcrumbs({ pathname, sections, phone = false, className }) {
  const searchParams = useSearchParams();
  const name = useCrumbLabel();
  const [unfolded, setUnfolded] = useState("");
  const trail = buildTrail(pathname, searchParams, sections, name);
  const key = `${pathname}?${searchParams?.toString() || ""}`;
  const open = unfolded === key;

  // On the dashboard a phone has nothing to show beyond the page itself.
  if (phone && trail.length < 2) return null;

  const fold = phone && trail.length > 3 && !open;
  const last = trail.length - 1;

  return (
    <nav aria-label="Breadcrumb" className={cn("min-w-0", className)} data-admin-breadcrumbs={phone ? "phone" : "desktop"}>
      <ol className={cn("flex min-w-0 items-center gap-0.5 text-[13px]", open ? "flex-wrap" : "flex-nowrap")}>
        {trail.map((crumb, index) => {
          const current = index === last;
          const hidden = fold && index > 0 && index < last - 1;
          const content = crumb.home ? (
            <>
              <House size={15} aria-hidden="true" className="shrink-0" />
              <span className={phone ? "sr-only" : undefined}>{crumb.label}</span>
            </>
          ) : (
            <span className="truncate">{crumb.label}</span>
          );
          return [
            index > 0 && !hidden ? <Separator key={`s${index}`} /> : null,
            fold && index === 1 ? (
              <li key="fold" className="shrink-0">
                <button
                  type="button"
                  onClick={() => setUnfolded(key)}
                  aria-label="Show the full path"
                  title={trail.slice(1, last - 1).map((c) => c.label).join(" › ")}
                  className="inline-flex h-7 cursor-pointer items-center rounded-md px-1.5 font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  …
                </button>
              </li>
            ) : null,
            hidden ? null : (
              <li key={`c${index}`} className={cn("flex min-w-0 items-center", current ? "shrink" : "shrink-[2]")}>
                {current || !crumb.href ? (
                  <span
                    aria-current={current ? "page" : undefined}
                    title={crumb.label}
                    className={cn(
                      "inline-flex h-7 min-w-0 items-center gap-1.5 px-1.5",
                      current ? "max-w-[min(60vw,28rem)] font-semibold text-slate-900" : "max-w-[12rem] text-slate-500"
                    )}
                  >
                    {content}
                  </span>
                ) : (
                  <Link
                    href={crumb.href}
                    title={crumb.home ? "Dashboard" : crumb.label}
                    className="inline-flex h-7 min-w-0 max-w-[12rem] items-center gap-1.5 rounded-md px-1.5 font-medium text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
                  >
                    {content}
                  </Link>
                )}
              </li>
            ),
          ];
        })}
      </ol>
    </nav>
  );
}
