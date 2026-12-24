import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Mail,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from "@/components/icons";
import { cn } from "@/lib/cn";
import { STORE_ADDRESS, STORE_MAP_URL, SUPPORT_PHONE_DISPLAY, SUPPORT_WHATSAPP_URL } from "@/lib/contact";

function Block({ block }) {
  if (!block) return null;

  if (block.type === "p") {
    return <p className="text-[15px] leading-relaxed text-ink/80">{renderInline(block.text)}</p>;
  }

  if (block.type === "note") {
    return (
      <div className="rounded-2xl border border-amber-300/50 bg-amber-50/90 px-4 py-3 text-[14px] leading-relaxed text-amber-950">
        <span className="font-semibold">Important: </span>
        {renderInline(block.text)}
      </div>
    );
  }

  if (block.type === "ul") {
    return (
      <ul className="grid gap-2">
        {block.items.map((item) => (
          <li key={item} className="flex gap-2.5 text-[15px] leading-relaxed text-ink/80">
            <CheckCircle2 aria-hidden="true" size={16} className="mt-1 shrink-0 text-brand" />
            <span>{renderInline(item)}</span>
          </li>
        ))}
      </ul>
    );
  }

  if (block.type === "table") {
    return (
      <div className="overflow-hidden rounded-2xl border border-line/70 bg-[#faf8f4]">
        <table className="w-full text-left text-sm">
          <thead className="bg-ink text-white">
            <tr>
              {block.headers.map((header) => (
                <th key={header} className="px-4 py-3 font-display font-semibold">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row) => (
              <tr key={row.join("-")} className="border-t border-line/60">
                {row.map((cell, index) => (
                  <td key={`${cell}-${index}`} className="px-4 py-3 text-ink/80">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (block.type === "returnAddress") {
    return (
      <div className="rounded-2xl border-2 border-dashed border-brand/35 bg-white p-4 sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">Send approved returns to</p>
        <p className="mt-2 font-display text-lg text-ink">Masti Mall (Returns)</p>
        <p className="mt-1 text-[15px] leading-relaxed text-ink/80">{STORE_ADDRESS}</p>
        <p className="mt-1 text-[15px] text-ink/80">
          Phone / WhatsApp: <span className="whitespace-nowrap">{SUPPORT_PHONE_DISPLAY}</span>
        </p>
        <a
          href={STORE_MAP_URL}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-brand"
        >
          <MapPin size={15} aria-hidden="true" />
          Open in Google Maps
        </a>
      </div>
    );
  }

  if (block.type === "contact") {
    return (
      <div className="grid gap-2 rounded-2xl border border-brand/20 bg-brand-soft/70 p-4 sm:grid-cols-2">
        {block.email ? (
          <a href={`mailto:${block.email}`} className="inline-flex items-center gap-2 text-sm font-semibold text-brand">
            <Mail size={15} aria-hidden="true" />
            {block.email}
          </a>
        ) : null}
        {block.whatsapp ? (
          <a
            href={`https://wa.me/${String(block.whatsapp).replace(/\D/g, "")}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-brand"
          >
            <MessageCircle size={15} aria-hidden="true" />
            {block.whatsapp}
          </a>
        ) : null}
        {block.website ? (
          <a
            href={block.website.startsWith("http") ? block.website : `https://${block.website}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-brand sm:col-span-2"
          >
            <ShieldCheck size={15} aria-hidden="true" />
            {block.website.replace(/^https?:\/\//, "")}
          </a>
        ) : null}
        <a
          href={STORE_MAP_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-start gap-2 text-sm font-semibold text-brand sm:col-span-2"
        >
          <MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          {STORE_ADDRESS}
        </a>
        {block.business ? <p className="text-sm text-ink/70 sm:col-span-2">Business: {block.business}</p> : null}
      </div>
    );
  }

  return null;
}

function renderInline(text = "") {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

export function PolicyDocument({
  eyebrow,
  title,
  summary,
  updated,
  accent = "brand",
  sections = [],
  related = [],
}) {
  const accents = {
    brand: "from-[#eef2ff] via-white to-[#fff7ed]",
    rose: "from-[#fff1f2] via-white to-[#fff7ed]",
    teal: "from-[#ecfdf5] via-white to-[#eef2ff]",
    ink: "from-[#f8fafc] via-white to-[#eef2ff]",
  };

  return (
    <div className="relative overflow-hidden">
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-[28rem] bg-gradient-to-b opacity-90",
          accents[accent] || accents.brand
        )}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:py-12">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted transition hover:text-brand"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to shop
        </Link>

        <div className="mt-5 grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
          <aside className="hidden lg:sticky lg:top-28 lg:block">
            <div className="rounded-3xl border border-line/70 bg-white/80 p-4 shadow-soft backdrop-blur">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-muted">On this page</p>
              <nav className="mt-3 grid gap-1" aria-label="Policy sections">
                {sections.map((section, index) => (
                  <a
                    key={section.id || section.title}
                    href={`#${section.id}`}
                    className="rounded-xl px-2.5 py-2 text-[13px] font-medium text-ink/70 transition hover:bg-brand-soft hover:text-brand"
                  >
                    <span className="mr-1.5 text-ink-muted">{index + 1}.</span>
                    {section.shortTitle || section.title.replace(/^\d+\.\s*/, "")}
                  </a>
                ))}
              </nav>
            </div>
          </aside>

          <div>
            <header className="overflow-hidden rounded-[1.75rem] border border-white/70 bg-white/85 p-5 shadow-[0_20px_50px_-30px_rgba(15,23,42,0.45)] backdrop-blur sm:p-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand">{eyebrow}</p>
              <h1 className="mt-2 max-w-3xl font-display text-[2rem] font-semibold leading-tight text-ink sm:text-[2.6rem]">
                {title}
              </h1>
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink/75">{summary}</p>
              {updated ? <p className="mt-3 text-xs font-medium text-ink-muted">{updated}</p> : null}

              {related.length ? (
                <div className="mt-5 flex flex-wrap gap-2">
                  {related.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="inline-flex items-center gap-1 rounded-full border border-line/70 bg-[#faf8f4] px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand/30 hover:bg-brand-soft hover:text-brand"
                    >
                      {item.label}
                      <ChevronRight size={13} aria-hidden="true" />
                    </Link>
                  ))}
                </div>
              ) : null}
            </header>

            <div className="mt-5 grid gap-4">
              {sections.map((section, index) => (
                <section
                  key={section.id || section.title}
                  id={section.id}
                  className="scroll-mt-28 rounded-[1.5rem] border border-line/60 bg-white p-5 shadow-soft sm:p-6"
                >
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-brand-soft font-display text-sm font-bold text-brand">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-lg font-semibold text-ink sm:text-xl">{section.title}</h2>
                      <div className="mt-3 grid gap-3">
                        {(section.blocks || []).map((block, blockIndex) => (
                          <Block key={`${section.id}-${blockIndex}`} block={block} />
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/"
                className="inline-flex h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white shadow-soft"
              >
                Continue shopping
              </Link>
              <a
                href={SUPPORT_WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink"
              >
                <MessageCircle size={15} aria-hidden="true" />
                WhatsApp {SUPPORT_PHONE_DISPLAY}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
