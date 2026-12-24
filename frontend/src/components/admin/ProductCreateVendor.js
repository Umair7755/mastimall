"use client";

import { useEffect, useState } from "react";
import { Camera, Images, Loader2, Plus, Store, Trash2, UserCheck, X } from "@/components/icons";
import { AdminField, AdminInput, AdminTextarea, Card } from "@/components/admin/ui";
import { adminFetch } from "@/lib/admin";
import { uploadVendorCard } from "@/lib/adminUpload";
import { cn } from "@/lib/cn";
import { normalizePhone } from "@/lib/phone";

export const EMPTY_VENDOR = { vendorId: "", name: "", phone: "", address: "", stock: "", price: "", cards: [] };
const MAX_CARDS = 6;
const FIELD = "h-12 rounded-xl text-base lg:h-10 lg:text-sm";

/** True when the shopkeeper typed anything into the optional vendor box. */
export function vendorTouched(vendor) {
  return Boolean(
    vendor && (vendor.name.trim() || vendor.phone.trim() || vendor.address.trim() || vendor.stock || vendor.price || vendor.cards.length)
  );
}

/** Body for POST /admin/products/:id/vendors (same rules as the vendor page). */
export function vendorPayload(vendor) {
  return {
    name: vendor.name,
    phone: vendor.phone,
    address: vendor.address,
    stock: vendor.stock === "" ? null : Number(vendor.stock),
    price: Number(vendor.price) || null,
    cards: vendor.cards,
    ...(vendor.vendorId ? { vendorId: vendor.vendorId } : {}),
  };
}

function matchVendors(vendors, name) {
  const text = name.trim().toLowerCase();
  if (!text) return [];
  const digits = normalizePhone(name);
  return vendors
    .filter((item) => item.name.toLowerCase().includes(text) || (digits.length > 2 && item.phone.includes(digits)))
    .slice(0, 4);
}

/**
 * Optional vendor on the "Add product" page. Saved right after the product is created.
 * `value` is null while closed; `onUploading` lets the form wait for card photos.
 */
export function ProductCreateVendor({ value, onChange, onUploading, disabled = false }) {
  const [saved, setSaved] = useState([]);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState("");
  const open = value != null;

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    // Only powers the "already saved" shortcuts, so a failure here is not shown.
    adminFetch("/admin/vendors")
      .then((data) => {
        if (alive) setSaved(data.vendors || []);
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [open]);

  useEffect(() => {
    onUploading?.(uploading > 0);
  }, [uploading, onUploading]);

  if (!open) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
            <Store size={19} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Vendor (optional)</p>
            <p className="text-xs text-slate-500">Who sells you this item, their price and stock. You can also add it later.</p>
          </div>
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange({ ...EMPTY_VENDOR })}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 sm:w-auto lg:min-h-9"
        >
          <Plus size={16} aria-hidden="true" />
          Add vendor
        </button>
      </Card>
    );
  }

  const vendor = value;
  const busy = disabled || uploading > 0;
  const suggestions = !vendor.vendorId ? matchVendors(saved, vendor.name) : [];
  const set = (key, next) => onChange({ ...vendor, [key]: next });

  async function onPhotos(event) {
    const files = Array.from(event.target.files || []).slice(0, MAX_CARDS - vendor.cards.length);
    event.target.value = "";
    if (!files.length) return;
    setError("");
    setUploading(files.length);
    for (const file of files) {
      try {
        const card = await uploadVendorCard(file);
        onChange((prev) => (prev ? { ...prev, cards: [...prev.cards, card].slice(0, MAX_CARDS) } : prev));
      } catch (err) {
        setError(err.status ? err.message : "Photo did not upload. Check your internet and try again.");
      }
      setUploading((count) => count - 1);
    }
  }

  const photoButton =
    "flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition focus-within:ring-2 focus-within:ring-indigo-300 lg:min-h-10";

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 pl-4 pr-2">
        <div className="flex items-center gap-2">
          <Store size={17} className="text-indigo-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Vendor (optional)</h2>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={busy}
          className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-slate-500 hover:bg-slate-100 disabled:opacity-40 lg:min-h-9"
        >
          <X size={16} aria-hidden="true" />
          Remove
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 p-3 sm:grid-cols-2 sm:p-4">
        <div className="sm:col-span-2">
          <AdminField label="Vendor name *">
            <AdminInput
              className={FIELD}
              value={vendor.name}
              onChange={(event) => onChange({ ...vendor, vendorId: "", name: event.target.value })}
              placeholder="e.g. Ali Toys, Shah Alam Market"
              maxLength={80}
              autoComplete="off"
              autoCapitalize="words"
              disabled={disabled}
            />
          </AdminField>
          {suggestions.length ? (
            <div className="mt-2">
              <p className="text-xs text-slate-500">Already saved? Tap to fill everything:</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...vendor,
                        vendorId: item.id,
                        name: item.name,
                        phone: item.phone,
                        address: item.address,
                        cards: [...item.cards, ...vendor.cards].slice(0, MAX_CARDS),
                      })
                    }
                    className="min-h-11 max-w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-left hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    <span className="block truncate text-sm font-semibold text-slate-900">{item.name}</span>
                    {item.phone ? <span className="block text-xs text-slate-500">{item.phone}</span> : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {vendor.vendorId ? (
            <p className="mt-2 inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-1.5 text-sm text-emerald-800">
              <UserCheck size={16} aria-hidden="true" />
              Saved vendor. Just add price and stock.
            </p>
          ) : null}
        </div>

        <AdminField label="Phone number">
          <AdminInput
            className={FIELD}
            type="tel"
            inputMode="tel"
            value={vendor.phone}
            onChange={(event) => set("phone", event.target.value)}
            placeholder="03XX XXXXXXX"
            maxLength={20}
            autoComplete="off"
            disabled={disabled}
          />
        </AdminField>
        <div className="grid grid-cols-2 gap-3">
          <AdminField label="Vendor price (Rs)">
            <AdminInput
              className={FIELD}
              inputMode="decimal"
              value={vendor.price}
              onChange={(event) => {
                const next = event.target.value.replace(/,/g, "");
                if (/^\d{0,7}(\.\d{0,2})?$/.test(next)) set("price", next);
              }}
              placeholder="Per piece"
              autoComplete="off"
              disabled={disabled}
            />
          </AdminField>
          <AdminField label="Stock vendor has">
            <AdminInput
              className={FIELD}
              inputMode="numeric"
              value={vendor.stock}
              onChange={(event) => set("stock", event.target.value.replace(/\D/g, "").slice(0, 7))}
              placeholder="Pieces"
              autoComplete="off"
              disabled={disabled}
            />
          </AdminField>
        </div>
        <AdminField label="Address" className="sm:col-span-2">
          <AdminTextarea
            className="min-h-20 rounded-xl text-base lg:text-sm"
            rows={2}
            value={vendor.address}
            onChange={(event) => set("address", event.target.value)}
            placeholder="Shop no, floor, market, city"
            maxLength={300}
            disabled={disabled}
          />
        </AdminField>

        <div className="sm:col-span-2">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Visiting card photo</p>
          {vendor.cards.length || uploading ? (
            <ul className="mb-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {vendor.cards.map((card, index) => (
                <li key={card.url} className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={card.url} alt={`Visiting card ${index + 1}`} className="aspect-[4/3] w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => set("cards", vendor.cards.filter((item) => item !== card))}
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
          {vendor.cards.length < MAX_CARDS ? (
            <div className={cn("flex gap-2", busy && "pointer-events-none opacity-60")}>
              <label className={cn(photoButton, "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100")}>
                <Camera size={18} aria-hidden="true" />
                Take photo
                <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={onPhotos} />
              </label>
              <label className={cn(photoButton, "border-slate-200 bg-white text-slate-700 hover:bg-slate-50")}>
                <Images size={18} aria-hidden="true" />
                From gallery
                <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={onPhotos} />
              </label>
            </div>
          ) : null}
          {error ? (
            <p role="alert" className="mt-2 text-sm text-rose-600">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
