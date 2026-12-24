"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Pencil, Plus, Trash2 } from "@/components/icons";
import { HeroSlideForm, newSlide } from "@/components/admin/HeroSlideForm";
import { SortableList } from "@/components/admin/SortableList";
import { AdminButton, Badge, Card, PageHeader } from "@/components/admin/ui";
import { HERO_TONES } from "@/components/home/HeroSlide";
import { adminFetch, adminMutate } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { confirmAction } from "@/components/admin/dialogs";

const MAX_SLIDES = 10;

export default function AdminHomeBannersPage() {
  const [slides, setSlides] = useState(null);
  const [links, setLinks] = useState([]);
  /** null = list, otherwise the banner being added or edited. */
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const topRef = useRef(null);

  useEffect(() => {
    let alive = true;
    adminFetch("/admin/settings/hero")
      .then((data) => alive && setSlides(data.slides || []))
      .catch((err) => {
        if (!alive) return;
        setError(
          err.status === 404
            ? "The backend is still running an older version without banners. Restart it (or deploy the new backend), then reload this page."
            : err.message
        );
      });
    // Only fills the "button opens" menu: a custom link still works if this fails.
    adminFetch("/admin/categories")
      .then((data) => {
        if (!alive) return;
        setLinks(
          (data.categories || [])
            .filter((item) => item.active && item.departmentSlug)
            .map((item) => ({
              href: `/${item.departmentSlug}/${item.slug}`,
              label: [item.departmentName, item.parentName, item.name].filter(Boolean).join(" › "),
            }))
        );
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, []);

  /** The whole list is saved each time, so order, hide and delete are live right away. */
  async function save(next, message) {
    const previous = slides;
    setSlides(next);
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const data = await adminMutate("/admin/settings/hero", { method: "PUT", body: JSON.stringify({ slides: next }) }, ["home"]);
      setSlides(data.slides);
      setNotice(message);
      return true;
    } catch (err) {
      setSlides(previous);
      setError(err.status ? err.message : "Not saved. Check your internet and try again.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function openForm(slide) {
    setNotice("");
    setError("");
    setEditing(slide);
    topRef.current?.scrollIntoView({ block: "start" });
  }

  async function saveSlide(slide) {
    const exists = slides.some((item) => item.id === slide.id);
    const next = exists ? slides.map((item) => (item.id === slide.id ? slide : item)) : [...slides, slide];
    if (await save(next, "Banner saved.")) {
      setEditing(null);
      topRef.current?.scrollIntoView({ block: "start" });
    }
  }

  async function remove(slide) {
    const ok = await confirmAction({
      title: "Delete this banner?",
      detail: slide.title || "Photo banner",
      content: "It will be removed from the home page. This cannot be undone.",
      okText: "Delete",
    });
    if (!ok) return;
    save(slides.filter((item) => item.id !== slide.id), "Banner deleted.");
  }

  const visible = (slides || []).filter((item) => item.active).length;
  const iconButton = "grid h-11 w-11 shrink-0 place-items-center rounded-lg border disabled:opacity-50 lg:h-9 lg:w-9";

  return (
    <div ref={topRef} className="scroll-mt-20">
      <PageHeader
        title="Home banners"
        description="The big sliding banners at the top of the home page. Best with 2 to 5 banners."
        actions={
          slides && !editing ? (
            <AdminButton type="button" onClick={() => openForm(newSlide())} disabled={saving || slides.length >= MAX_SLIDES}>
              <Plus size={16} aria-hidden="true" />
              Add banner
            </AdminButton>
          ) : null
        }
      />

      {notice ? (
        <p role="status" className="mb-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-800">
          {notice} The store updates within a minute.
        </p>
      ) : null}
      {error && !editing ? (
        <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-semibold text-rose-700">
          {error}
        </p>
      ) : null}
      {!slides && !error ? <p className="text-sm text-slate-500">Loading banners…</p> : null}

      {editing ? (
        <HeroSlideForm
          key={editing.id}
          slide={editing}
          isNew={!slides.some((item) => item.id === editing.id)}
          links={links}
          saving={saving}
          error={error}
          onSave={saveSlide}
          onCancel={() => setEditing(null)}
        />
      ) : null}

      {slides && !editing ? (
        slides.length ? (
          <Card className="overflow-hidden">
            <p className="border-b border-slate-100 px-3 py-3 text-xs text-slate-500 sm:px-4">
              {visible} of {slides.length} showing on the store. Press and hold a row, then drag, to change the order.
            </p>
            <SortableList
              className="divide-y divide-slate-100"
              itemClassName="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3 sm:flex-nowrap sm:px-4"
              items={slides}
              disabled={saving}
              onReorder={(ids) => save(ids.map((id) => slides.find((item) => item.id === id)), "New order saved.")}
              renderItem={(slide, { handle }) => (
                <>
                  {handle}
                  <span
                    className={cn("h-14 w-20 shrink-0 overflow-hidden rounded-lg sm:w-28", !slide.active && "opacity-40")}
                    style={{ background: HERO_TONES[slide.tone]?.background }}
                  >
                    {slide.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={slide.image} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
                    ) : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold text-slate-900">
                      {[slide.title, slide.highlight].filter(Boolean).join(" ") || "Photo banner"}
                    </p>
                    <p className="truncate text-xs text-slate-500">{slide.ctaHref || "No link"}</p>
                    {slide.active ? null : <Badge tone="amber">Hidden</Badge>}
                  </div>
                  <div className="flex w-full justify-end gap-2 sm:w-auto">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => openForm(slide)}
                      className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-sm font-semibold text-indigo-700 disabled:opacity-50 sm:flex-none lg:h-9"
                    >
                      <Pencil size={14} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        save(
                          slides.map((item) => (item.id === slide.id ? { ...item, active: !item.active } : item)),
                          slide.active ? "Banner hidden." : "Banner is showing."
                        )
                      }
                      aria-label={slide.active ? "Hide banner" : "Show banner"}
                      className={cn(
                        iconButton,
                        slide.active ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      )}
                    >
                      {slide.active ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => remove(slide)}
                      aria-label="Delete banner"
                      className={cn(iconButton, "border-rose-200 bg-rose-50 text-rose-700")}
                    >
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </div>
                </>
              )}
            />
          </Card>
        ) : (
          <Card className="px-4 py-10 text-center text-sm text-slate-500">
            No banners, so the home page starts with categories and products. Tap “Add banner” to create one.
          </Card>
        )
      ) : null}
    </div>
  );
}
