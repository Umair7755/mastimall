"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Images, Loader2, Trash2, UserCheck, X } from "@/components/icons";
import { AdminButton, AdminField, AdminInput, AdminTextarea, Card } from "@/components/admin/ui";
import { adminFetch } from "@/lib/admin";
import { uploadVendorCard } from "@/lib/adminUpload";
import { cn } from "@/lib/cn";
import { normalizePhone } from "@/lib/phone";

const EMPTY = { vendorId: "", name: "", phone: "", address: "", stock: "", price: "", cards: [] };
const MAX_CARDS = 6;
/** 48px tall with 16px text: easy to tap, and iPhones do not zoom in on focus. */
const FIELD = "h-12 rounded-xl text-base";

const draftKey = (productId) => `vendor-draft:${productId}`;

/** Opening the camera can make a phone reload the page, so an unfinished vendor is kept for this tab. */
export function readVendorDraft(productId) {
  try {
    const draft = JSON.parse(window.sessionStorage.getItem(draftKey(productId)) || "null");
    return draft ? { ...EMPTY, ...draft } : null;
  } catch {
    return null;
  }
}

export function writeVendorDraft(productId, form) {
  try {
    const used = form.name || form.phone || form.address || form.stock || form.price || form.cards.length;
    if (used) window.sessionStorage.setItem(draftKey(productId), JSON.stringify(form));
    else window.sessionStorage.removeItem(draftKey(productId));
  } catch {
    /* storage is optional */
  }
}

function matchVendors(vendors, name) {
  const text = name.trim().toLowerCase();
  const digits = normalizePhone(name);
  return vendors
    .filter((item) => item.name.toLowerCase().includes(text) || (digits.length > 2 && item.phone.includes(digits)))
    .slice(0, 4);
}

/**
 * Add or edit one vendor of a product.
 * `link` = the product-vendor being edited, or null when adding.
 * `savedVendors` = vendors already used on other products, offered while typing the name.
 */
export function VendorForm({ productId, link = null, savedVendors = [], onSaved, onCancel }) {
  const [form, setForm] = useState(() =>
    link
      ? {
          vendorId: link.vendor.id,
          name: link.vendor.name,
          phone: link.vendor.phone,
          address: link.vendor.address,
          stock: link.stock == null ? "" : String(link.stock),
          price: link.price == null ? "" : String(link.price),
          cards: link.vendor.cards,
        }
      : readVendorDraft(productId) || EMPTY
  );
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const formRef = useRef(null);
  const nameRef = useRef(null);

  const suggestions = !link && !form.vendorId && !saving ? matchVendors(savedVendors, form.name) : [];
  const busy = saving || uploading > 0;

  useEffect(() => {
    if (!link) writeVendorDraft(productId, form);
  }, [link, productId, form]);

  useEffect(() => {
    formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, []);

  function setField(key, value) {
    // The form clears when a save finishes, so typing during a slow save would be lost.
    if (saving) return;
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function fillFromSaved(vendor) {
    setForm((prev) => ({
      ...prev,
      vendorId: vendor.id,
      name: vendor.name,
      phone: vendor.phone,
      address: vendor.address,
      // Keep any card photo that was just taken.
      cards: [...vendor.cards, ...prev.cards].slice(0, MAX_CARDS),
    }));
  }

  async function onPhotos(event) {
    const files = Array.from(event.target.files || []).slice(0, MAX_CARDS - form.cards.length);
    event.target.value = "";
    if (!files.length) return;
    setError("");
    setUploading(files.length);
    for (const file of files) {
      try {
        const card = await uploadVendorCard(file);
        setForm((prev) => ({ ...prev, cards: [...prev.cards, card].slice(0, MAX_CARDS) }));
      } catch (err) {
        setError(err.status ? err.message : "Photo did not upload. Check your internet and try again.");
      }
      setUploading((count) => count - 1);
    }
  }

  async function save(addAnother) {
    if (busy) return;
    if (form.name.trim().length < 2) {
      setError("Enter the vendor name.");
      nameRef.current?.focus();
      return;
    }
    setSaving(true);
    setError("");
    const payload = {
      name: form.name,
      phone: form.phone,
      address: form.address,
      stock: form.stock === "" ? null : Number(form.stock),
      // 0 is treated as "not known", so it never wins as the lowest price.
      price: Number(form.price) || null,
      cards: form.cards,
      ...(form.vendorId && !link ? { vendorId: form.vendorId } : {}),
    };
    try {
      const data = await adminFetch(
        link ? `/admin/product-vendors/${link.id}` : `/admin/products/${productId}/vendors`,
        { method: link ? "PATCH" : "POST", body: JSON.stringify(payload) }
      );
      if (!link) writeVendorDraft(productId, EMPTY);
      setForm(EMPTY);
      onSaved(data.vendor, addAnother);
      if (addAnother) {
        nameRef.current?.focus({ preventScroll: true });
        formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    } catch (err) {
      setError(err.status ? err.message : "Not saved. Check your internet and try again.");
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    if (!link) writeVendorDraft(productId, EMPTY);
    onCancel();
  }

  const photoButton =
    "flex min-h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition focus-within:ring-2 focus-within:ring-indigo-300";

  return (
    <div ref={formRef} className="scroll-mt-16 lg:scroll-mt-20">
      <Card className="mb-4">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save(false);
          }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 pl-4 pr-2">
            <h2 className="text-base font-semibold text-slate-900">{link ? "Edit vendor" : "Add vendor"}</h2>
            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              aria-label="Close form"
              className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-slate-500 hover:bg-slate-100 disabled:opacity-40"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 p-3 sm:grid-cols-2 sm:p-4">
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Visiting card photo</p>
              {form.cards.length || uploading ? (
                <ul className="mb-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {form.cards.map((card, index) => (
                    <li key={card.url} className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={card.url} alt={`Visiting card ${index + 1}`} className="aspect-[4/3] w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setField("cards", form.cards.filter((item) => item !== card))}
                        aria-label={`Remove visiting card ${index + 1}`}
                        className="absolute right-1 top-1 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white/95 text-rose-600 shadow-sm"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                  {uploading ? (
                    <li className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-indigo-300 bg-indigo-50 text-indigo-600">
                      <Loader2 size={20} className="animate-spin" aria-label="Uploading photo" />
                    </li>
                  ) : null}
                </ul>
              ) : null}
              {form.cards.length < MAX_CARDS ? (
                <div className={cn("flex gap-2", busy && "pointer-events-none opacity-60")}>
                  <label className={cn(photoButton, "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100")}>
                    <Camera size={20} aria-hidden="true" />
                    Take photo
                    <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={onPhotos} />
                  </label>
                  <label className={cn(photoButton, "border-slate-200 bg-white text-slate-700 hover:bg-slate-50")}>
                    <Images size={20} aria-hidden="true" />
                    From gallery
                    <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={onPhotos} />
                  </label>
                </div>
              ) : null}
            </div>

            <div className="sm:col-span-2">
              <AdminField label="Vendor name *">
                <AdminInput
                  ref={nameRef}
                  className={FIELD}
                  value={form.name}
                  onChange={(event) => setField("name", event.target.value)}
                  placeholder="e.g. Ali Toys, Shah Alam Market"
                  maxLength={80}
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="next"
                />
              </AdminField>
              {suggestions.length ? (
                <div className="mt-2">
                  <p className="text-xs text-slate-500">Already saved? Tap to fill everything:</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {suggestions.map((vendor) => (
                      <button
                        key={vendor.id}
                        type="button"
                        onClick={() => fillFromSaved(vendor)}
                        className="min-h-11 max-w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left hover:border-indigo-300 hover:bg-indigo-50"
                      >
                        <span className="block truncate text-sm font-semibold text-slate-900">{vendor.name}</span>
                        {vendor.phone ? <span className="block text-xs text-slate-500">{vendor.phone}</span> : null}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {!link && form.vendorId ? (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-emerald-50 py-1 pl-3 pr-1 text-sm text-emerald-800">
                  <span className="inline-flex items-center gap-2">
                    <UserCheck size={16} aria-hidden="true" />
                    Saved vendor. Just add price and stock.
                  </span>
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...EMPTY, stock: prev.stock, price: prev.price }))}
                    className="min-h-10 shrink-0 cursor-pointer rounded-lg px-3 font-semibold hover:bg-emerald-100"
                  >
                    Clear
                  </button>
                </div>
              ) : null}
              {link?.vendor.productCount > 1 ? (
                <p className="mt-2 text-xs text-amber-700">
                  This vendor is on {link.vendor.productCount} products. Name, phone, address and card photos change on all of
                  them; stock and price change
                  only here.
                </p>
              ) : null}
            </div>

            <AdminField label="Phone number" className="sm:col-span-2">
              <AdminInput
                className={FIELD}
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={(event) => setField("phone", event.target.value)}
                placeholder="03XX XXXXXXX"
                maxLength={20}
                autoComplete="off"
              />
            </AdminField>
            <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:gap-4">
              <AdminField label="Vendor price (Rs)">
                <AdminInput
                  className={FIELD}
                  inputMode="decimal"
                  value={form.price}
                  onChange={(event) => {
                    const value = event.target.value.replace(/,/g, "");
                    if (/^\d{0,7}(\.\d{0,2})?$/.test(value)) setField("price", value);
                  }}
                  placeholder="Per piece"
                  autoComplete="off"
                />
              </AdminField>
              <AdminField label="Stock vendor has">
                <AdminInput
                  className={FIELD}
                  inputMode="numeric"
                  value={form.stock}
                  onChange={(event) => setField("stock", event.target.value.replace(/\D/g, "").slice(0, 7))}
                  placeholder="Pieces"
                  autoComplete="off"
                />
              </AdminField>
            </div>
            <AdminField label="Address" className="sm:col-span-2">
              <AdminTextarea
                className="min-h-20 rounded-xl text-base"
                rows={2}
                value={form.address}
                onChange={(event) => setField("address", event.target.value)}
                placeholder="Shop no, floor, market, city"
                maxLength={300}
              />
            </AdminField>
          </div>

          <div className="sticky bottom-[var(--admin-bar)] rounded-b-xl border-t border-slate-100 bg-white px-3 py-3 sm:px-4">
            {error ? (
              <p role="alert" className="mb-2 text-sm font-medium text-rose-600">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2 sm:justify-end">
              {link ? null : (
                <AdminButton
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => save(true)}
                  className="h-12 flex-1 cursor-pointer rounded-xl sm:flex-none sm:px-5"
                >
                  Save &amp; add next
                </AdminButton>
              )}
              <AdminButton type="submit" disabled={busy} className="h-12 flex-1 cursor-pointer rounded-xl sm:flex-none sm:px-8">
                {saving ? "Saving…" : uploading ? "Uploading photo…" : "Save"}
              </AdminButton>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}
