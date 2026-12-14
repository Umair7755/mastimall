"use client";

import { useState } from "react";
import { ImageField } from "@/components/admin/ImageField";
import { AdminButton, AdminField, AdminInput, AdminSelect, AdminTextarea, Card } from "@/components/admin/ui";
import { HERO_TONES, HeroSlide } from "@/components/home/HeroSlide";
import { cn } from "@/lib/cn";

const PAGES = [
  { href: "/toys", label: "All toys" },
  { href: "/decor", label: "All decor" },
  { href: "/sales", label: "Sale deals" },
  { href: "/search?isNew=1&sort=new", label: "New arrivals" },
];
const CUSTOM = "custom";

export function newSlide() {
  return {
    id: `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    active: true,
    tone: "night",
    badge: "",
    title: "",
    highlight: "",
    text: "",
    ctaLabel: "Shop now",
    ctaHref: "/toys",
    points: [],
    image: "",
    mobileImage: "",
    imageOnly: false,
  };
}

/** Add or edit one home banner, with a live preview drawn by the store's own banner component. */
export function HeroSlideForm({ slide, isNew, links = [], saving, error, onSave, onCancel }) {
  const [form, setForm] = useState({ ...slide, points: [0, 1, 2].map((i) => slide.points?.[i] || "") });
  const [customLink, setCustomLink] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [problem, setProblem] = useState("");

  const options = [...PAGES, ...links];
  const known = !form.ctaHref || options.some((item) => item.href === form.ctaHref);
  const showCustom = customLink || !known;
  const busy = saving || uploads > 0;

  function setField(key, value) {
    setProblem("");
    setForm((prev) => ({ ...prev, [key]: value }));
  }
  const onBusy = (active) => setUploads((n) => n + (active ? 1 : -1));
  const cleaned = { ...form, ctaHref: form.ctaHref.trim(), points: form.points.map((item) => item.trim()).filter(Boolean) };

  function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (form.imageOnly && !form.image) return setProblem("Upload the banner photo first.");
    if (!form.imageOnly && !form.title.trim()) return setProblem("Write a title.");
    if (cleaned.ctaHref && !/^(\/(?!\/)|https?:\/\/)\S*$/i.test(cleaned.ctaHref)) {
      return setProblem("The link must start with / or https://");
    }
    onSave(cleaned);
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-4">
      <div>
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Preview</p>
        {/* Clicks are off so a tap here never leaves the form. */}
        <div inert className="@container grid min-h-[25rem] overflow-hidden rounded-[1.35rem] shadow-sm md:min-h-[23rem]">
          <HeroSlide slide={cleaned} priority preview />
        </div>
        {!form.image && !form.imageOnly ? (
          <p className="mt-2 text-xs text-slate-500">
            No photo yet: the store shows real product photos from the linked category beside the text.
          </p>
        ) : null}
      </div>

      <Card>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 p-3 sm:p-4">
          <p className="col-span-2 text-sm font-semibold text-slate-900">{isNew ? "New banner" : "Edit banner"}</p>

          <div className="col-span-2">
            <ImageField
              label="Banner photo"
              hint="Wide photo, about 1920 × 700. Keep the main toys on the right side, because the text is on the left."
              value={form.image}
              onChange={(url) => setField("image", url)}
              onBusy={onBusy}
              maxSide={2000}
            />
          </div>
          {form.image ? (
            <div className="col-span-2">
              <ImageField
                label="Phone photo (optional)"
                hint="Tall photo, about 900 × 1100. Without it, the middle of the wide photo is shown on phones."
                value={form.mobileImage}
                onChange={(url) => setField("mobileImage", url)}
                onBusy={onBusy}
                maxSide={1200}
                shape="tall"
              />
            </div>
          ) : null}

          <label className="col-span-2 inline-flex min-h-11 items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.imageOnly} onChange={(e) => setField("imageOnly", e.target.checked)} />
            My photo already has text on it (show only the photo)
          </label>

          {form.imageOnly ? (
            <AdminField label="Short description" className="col-span-2">
              <AdminInput
                value={form.title}
                maxLength={60}
                onChange={(e) => setField("title", e.target.value)}
                placeholder="Winter sale on remote cars"
              />
            </AdminField>
          ) : (
            <>
              <AdminField label="Title *" className="col-span-2 sm:col-span-1">
                <AdminInput value={form.title} maxLength={60} onChange={(e) => setField("title", e.target.value)} placeholder="Explore amazing" />
              </AdminField>
              <AdminField label="Yellow line" className="col-span-2 sm:col-span-1">
                <AdminInput value={form.highlight} maxLength={60} onChange={(e) => setField("highlight", e.target.value)} placeholder="RC toys!" />
              </AdminField>
              <AdminField label="Small label on top" className="col-span-2">
                <AdminInput value={form.badge} maxLength={40} onChange={(e) => setField("badge", e.target.value)} placeholder="Play · Learn · Grow" />
              </AdminField>
              <AdminField label="Text" className="col-span-2">
                <AdminTextarea
                  rows={2}
                  className="min-h-20"
                  value={form.text}
                  maxLength={180}
                  onChange={(e) => setField("text", e.target.value)}
                  placeholder="Racing power, speed and adventure in every ride."
                />
              </AdminField>
              <AdminField label="Button text" className="col-span-2 sm:col-span-1">
                <AdminInput value={form.ctaLabel} maxLength={30} onChange={(e) => setField("ctaLabel", e.target.value)} placeholder="Shop RC toys" />
              </AdminField>
            </>
          )}

          <AdminField label={form.imageOnly ? "Banner opens" : "Button opens"} className={cn("col-span-2", !form.imageOnly && "sm:col-span-1")}>
            <AdminSelect
              value={showCustom ? CUSTOM : form.ctaHref}
              onChange={(e) => {
                const custom = e.target.value === CUSTOM;
                setCustomLink(custom);
                if (!custom) setField("ctaHref", e.target.value);
              }}
            >
              <option value="">Nothing (no button)</option>
              <optgroup label="Pages">
                {PAGES.map((item) => (
                  <option key={item.href} value={item.href}>
                    {item.label}
                  </option>
                ))}
              </optgroup>
              {links.length ? (
                <optgroup label="Categories">
                  {links.map((item) => (
                    <option key={item.href} value={item.href}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
              ) : null}
              <option value={CUSTOM}>Other link…</option>
            </AdminSelect>
          </AdminField>
          {showCustom ? (
            <AdminField label="Link" className="col-span-2">
              <AdminInput
                value={form.ctaHref}
                inputMode="url"
                autoCapitalize="none"
                onChange={(e) => {
                  setCustomLink(true);
                  setField("ctaHref", e.target.value);
                }}
                placeholder="/toys/rc-cars or https://…"
              />
            </AdminField>
          ) : null}

          {form.imageOnly ? null : (
            <>
              <fieldset className="col-span-2">
                <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Small points (optional)</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {form.points.map((point, index) => (
                    <AdminInput
                      key={index}
                      aria-label={`Point ${index + 1}`}
                      value={point}
                      maxLength={30}
                      placeholder={["Creative play", "Happy childhood", "Fast delivery"][index]}
                      onChange={(e) => setField("points", form.points.map((item, i) => (i === index ? e.target.value : item)))}
                    />
                  ))}
                </div>
              </fieldset>
              <fieldset className="col-span-2">
                <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Colour</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {Object.entries(HERO_TONES).map(([key, tone]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={form.tone === key}
                      onClick={() => setField("tone", key)}
                      style={{ background: tone.background }}
                      className={cn(
                        "h-12 rounded-lg px-2 text-xs font-semibold text-white",
                        form.tone === key && "ring-2 ring-indigo-600 ring-offset-2"
                      )}
                    >
                      {tone.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          <label className="col-span-2 inline-flex min-h-11 items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.active} onChange={(e) => setField("active", e.target.checked)} />
            Show on the store
          </label>
        </div>

        <div className="sticky bottom-[var(--admin-bar)] z-10 rounded-b-xl border-t border-slate-100 bg-white px-3 py-3 sm:px-4">
          {problem || error ? (
            <p role="alert" className="mb-2 text-sm font-medium text-rose-600">
              {problem || error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <AdminButton type="submit" disabled={busy} className="flex-1 sm:flex-none sm:px-6">
              {uploads > 0 ? "Uploading photo…" : saving ? "Saving…" : "Save banner"}
            </AdminButton>
            <AdminButton type="button" variant="secondary" disabled={saving} onClick={onCancel}>
              Cancel
            </AdminButton>
          </div>
        </div>
      </Card>
    </form>
  );
}
