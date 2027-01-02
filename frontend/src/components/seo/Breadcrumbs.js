import Link from "next/link";
import { ChevronRight, House } from "@/components/icons";
import { JsonLd } from "@/components/seo/JsonLd";
import { absoluteUrl } from "@/lib/seo";

export function Breadcrumbs({ items }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: absoluteUrl(item.href) } : {}),
    })),
  };

  // Mobile: one compact, swipeable line (home icon, chevrons); the current page is hidden there
  // because the page heading already shows it. Desktop: full trail.
  return (
    <nav
      aria-label="Breadcrumb"
      className="no-scrollbar -mx-1 mb-3 overflow-x-auto px-1 text-xs text-ink-muted sm:mb-4 sm:text-sm"
    >
      <JsonLd data={data} />
      <ol className="flex w-max items-center gap-1 whitespace-nowrap sm:w-auto sm:flex-wrap sm:gap-1.5 sm:whitespace-normal">
        {items.map((item, index) => {
          const current = index === items.length - 1;
          const first = index === 0;
          return (
            <li
              key={`${item.label}-${index}`}
              className={`items-center gap-1 sm:gap-1.5 ${current && items.length > 1 ? "hidden sm:inline-flex" : "inline-flex"}`}
            >
              {index > 0 ? <ChevronRight aria-hidden="true" size={13} className="shrink-0 text-ink-muted/60" /> : null}
              {item.href && !current ? (
                <Link
                  href={item.href}
                  prefetch={false}
                  className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-1 font-medium text-ink-muted ring-1 ring-line/60 transition hover:text-brand sm:bg-transparent sm:px-0 sm:py-0 sm:ring-0 sm:hover:underline"
                >
                  {first ? <House aria-hidden="true" size={13} className="shrink-0" /> : null}
                  <span className={first ? "sr-only sm:not-sr-only" : ""}>{item.label}</span>
                </Link>
              ) : (
                <span aria-current="page" className="text-ink">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
