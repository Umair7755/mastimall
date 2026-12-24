"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ChevronDown,
  Images,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Plus,
  Trash2,
  X,
} from "@/components/icons";
import {
  AdminButton,
  AdminField,
  AdminInput,
  AdminTextarea,
  Badge,
  Card,
  FilterBar,
  PageHeader,
  Pagination,
  StatCard,
} from "@/components/admin/ui";
import { ALL_TIME, DateRangeFilter, applyRange } from "@/components/admin/DateRangeFilter";
import { adminFetch, formatMoney } from "@/lib/admin";
import { uploadVendorCard } from "@/lib/adminUpload";
import { cn } from "@/lib/cn";
import { whatsappChatUrl } from "@/lib/phone";
import { confirmAction } from "@/components/admin/dialogs";

const EMPTY = { name: "", phone: "", address: "", cards: [] };
const MAX_CARDS = 6;

function addedOn(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", year: "numeric" });
}

export default function AdminVendorsPage() {
  /** Typed in the search box; `query` is what was last searched and loaded. */
  const [q, setQ] = useState("");
  const [query, setQuery] = useState({ q: "", range: ALL_TIME, page: 1, limit: 10, tick: 0 });
  const { range, page, limit } = query;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  /** null = form closed, "new" = adding, or the vendor being edited. */
  const [editing, setEditing] = useState(null);
  const [openId, setOpenId] = useState("");
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) });
    if (query.q.trim()) params.set("q", query.q.trim());
    applyRange(params, query.range);
    adminFetch(`/admin/vendors/manage?${params}`)
      .then((next) => {
        if (!alive) return;
        setData(next);
        setError("");
      })
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [query]);

  /** Change what is shown (search, dates, page…) and load it. */
  function show(changes) {
    setQuery((prev) => ({ ...prev, ...changes, tick: prev.tick + 1 }));
  }

  const reload = () => show({});
  const setPage = (next) => show({ page: next });

  function search(event) {
    event.preventDefault();
    show({ q, page: 1 });
  }

  function changeRange(next) {
    show({ range: next, page: 1 });
  }

  function saved(vendor, isNew) {
    setEditing(null);
    setNotice(isNew ? `${vendor.name} added.` : `${vendor.name} saved.`);
    show(isNew ? { page: 1 } : {});
  }

  async function remove(vendor) {
    const onProducts = vendor.productCount
      ? `This vendor is on ${vendor.productCount} product${vendor.productCount === 1 ? "" : "s"}. It will be removed from ${vendor.productCount === 1 ? "it" : "them"} too. The products stay.\n\n`
      : "";
    const ok = await confirmAction({
      title: "Delete this vendor?",
      detail: vendor.name,
      content: `${onProducts}This cannot be undone.`,
      okText: "Delete",
    });
    if (!ok) return;
    setBusyId(vendor.id);
    try {
      await adminFetch(`/admin/vendors/${vendor.id}`, { method: "DELETE" });
      setNotice(`${vendor.name} deleted.`);
      if (openId === vendor.id) setOpenId("");
      if (editing?.id === vendor.id) setEditing(null);
      const lastOnPage = data?.items?.length === 1 && page > 1;
      if (lastOnPage) setPage(page - 1);
      else reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  const summary = data?.summary || { vendors: 0, withProducts: 0, links: 0 };
  const filtered = Boolean(query.q.trim() || range.from);
  const loading = !data && !error;

  return (
    <div>
      <PageHeader
        title="Vendors"
        description="Shops and people you buy from. Add them here or from a product’s Vendors page."
        actions={
          <>
            <DateRangeFilter
              value={range}
              onChange={changeRange}
              label="Added"
              className="min-w-0 flex-1 min-[420px]:w-52 min-[420px]:flex-none"
            />
            <AdminButton
              type="button"
              onClick={() => {
                setNotice("");
                setEditing("new");
              }}
            >
              <Plus size={16} aria-hidden="true" /> Add vendor
            </AdminButton>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-2 sm:gap-3">
        <StatCard
          label="Vendors"
          value={summary.vendors}
          hint="Saved shops and people"
          tone="indigo"
          active={!filtered}
          onClick={() => {
            setQ("");
            show({ q: "", range: ALL_TIME, page: 1 });
          }}
        />
        <StatCard label="Selling products" value={summary.withProducts} hint="Vendors on at least one product" tone="emerald" />
        <StatCard label="Product links" value={summary.links} hint="Vendor + product pairs" tone="amber" href="/admin/products" />
      </div>

      {editing ? (
        <VendorEditor
          key={editing === "new" ? "new" : editing.id}
          vendor={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={saved}
        />
      ) : null}

      <Card className="mb-4 p-3">
        <FilterBar value={q} onChange={setQ} onSubmit={search} placeholder="Search name, phone, market…" />
      </Card>

      {notice ? (
        <p role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
          {notice}
        </p>
      ) : null}
      {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}
      {loading && !data ? <p className="text-sm text-slate-500">Loading vendors…</p> : null}

      <div data-list-top className="grid scroll-mt-16 grid-cols-1 gap-3">
        {(data?.items || []).map((vendor) => (
          <VendorRow
            key={vendor.id}
            vendor={vendor}
            open={openId === vendor.id}
            busy={busyId === vendor.id}
            onToggle={() => setOpenId(openId === vendor.id ? "" : vendor.id)}
            onEdit={() => {
              setNotice("");
              setEditing(vendor);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onDelete={() => remove(vendor)}
          />
        ))}
        {data && !data.items.length ? (
          <Card className="p-6 text-center">
            <p className="text-sm text-slate-600">{filtered ? "No vendors match." : "No vendors yet."}</p>
            {!filtered ? (
              <AdminButton type="button" className="mt-3" onClick={() => setEditing("new")}>
                <Plus size={16} aria-hidden="true" /> Add your first vendor
              </AdminButton>
            ) : null}
          </Card>
        ) : null}
      </div>

      {data && data.total > 0 ? (
        <Card className="mt-4">
          <Pagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={(next) => show({ limit: next, page: 1 })}
          />
        </Card>
      ) : null}
    </div>
  );
}

/* ---------------- one vendor in the list ---------------- */

function VendorRow({ vendor, open, busy, onToggle, onEdit, onDelete }) {
  const wa = whatsappChatUrl(vendor.phone, "Assalam o Alaikum! This is Masti Mall.");
  const photo = vendor.cards?.[0]?.url;
  return (
    <Card className={cn("overflow-hidden transition", open && "ring-2 ring-indigo-200")}>
      <div className="flex items-start gap-3 p-3 sm:p-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 text-left"
        >
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover" />
          ) : (
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-100 to-sky-100 text-lg font-bold text-indigo-700">
              {vendor.name.slice(0, 1).toUpperCase()}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="truncate text-base font-semibold text-slate-900">{vendor.name}</span>
              <Badge tone={vendor.productCount ? "green" : "slate"}>
                {vendor.productCount} product{vendor.productCount === 1 ? "" : "s"}
              </Badge>
            </span>
            {vendor.phone ? <span className="mt-0.5 block text-sm font-medium tabular-nums text-slate-700">{vendor.phone}</span> : null}
            {vendor.address ? (
              <span className="mt-0.5 flex items-start gap-1 text-xs text-slate-500">
                <MapPin size={12} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span className="line-clamp-2">{vendor.address}</span>
              </span>
            ) : null}
            <span className="mt-1 block text-[11px] text-slate-400">Added {addedOn(vendor.createdAt)}</span>
          </span>
          <ChevronDown size={18} aria-hidden="true" className={cn("mt-1 shrink-0 text-slate-400 transition", open && "rotate-180")} />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-slate-100 px-3 py-2.5 sm:flex sm:flex-wrap sm:px-4">
        {vendor.phone ? (
          <a
            href={`tel:${vendor.phone}`}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-sm font-semibold text-indigo-700"
          >
            <Phone size={15} aria-hidden="true" /> Call
          </a>
        ) : null}
        {wa ? (
          <a
            href={wa}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-700"
          >
            <MessageCircle size={15} aria-hidden="true" /> WhatsApp
          </a>
        ) : null}
        <AdminButton type="button" variant="secondary" onClick={onEdit} className="h-10">
          <Pencil size={15} aria-hidden="true" /> Edit
        </AdminButton>
        <AdminButton
          type="button"
          variant="secondary"
          onClick={onDelete}
          disabled={busy}
          className="h-10 border-rose-200 text-rose-600 hover:bg-rose-50"
        >
          <Trash2 size={15} aria-hidden="true" /> {busy ? "Deleting…" : "Delete"}
        </AdminButton>
      </div>

      {open ? <VendorProducts vendor={vendor} /> : null}
    </Card>
  );
}

/** Products this vendor sells, with their price and stock. Loaded when the row is opened. */
function VendorProducts({ vendor }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    adminFetch(`/admin/vendors/${vendor.id}`)
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [vendor.id, vendor.updatedAt]);

  return (
    <div className="border-t border-slate-100 bg-slate-50/60 p-3 sm:p-4">
      {vendor.cards?.length ? (
        <div className="mb-3">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Visiting cards</p>
          <ul className="flex gap-2 overflow-x-auto">
            {vendor.cards.map((card, index) => (
              <li key={card.url} className="shrink-0">
                <a href={card.url} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={card.url}
                    alt={`Visiting card ${index + 1} of ${vendor.name}`}
                    className="h-24 w-32 rounded-lg border border-slate-200 bg-white object-cover"
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Products from this vendor</p>
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      {!data && !error ? <p className="text-sm text-slate-500">Loading…</p> : null}
      {data && !data.products.length ? (
        <p className="text-sm text-slate-500">
          Not on any product yet. Open a product and use its <b>Vendors</b> button to add this vendor.
        </p>
      ) : null}
      {data?.products.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {data.products.map((item) => (
            <li key={item.linkId}>
              <Link
                href={`/admin/products/${item.id}/vendors`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 transition hover:border-indigo-200 hover:bg-indigo-50/40"
              >
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400">
                    <Package size={18} aria-hidden="true" />
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-slate-900">{item.title}</span>
                  <span className="block text-xs text-slate-500">
                    Buy {item.price != null ? formatMoney(item.price) : "—"} · Stock {item.stock ?? "—"}
                    {item.salePrice != null ? ` · Sells ${formatMoney(item.salePrice)}` : ""}
                  </span>
                </span>
                {item.status !== "active" ? <Badge tone="amber">{item.status === "draft" ? "Hidden" : item.status}</Badge> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ---------------- add / edit form ---------------- */

function VendorEditor({ vendor, onCancel, onSaved }) {
  const [form, setForm] = useState(() =>
    vendor ? { name: vendor.name, phone: vendor.phone, address: vendor.address, cards: vendor.cards || [] } : EMPTY
  );
  const [uploading, setUploading] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nameRef = useRef(null);
  const boxRef = useRef(null);
  const busy = saving || uploading > 0;

  useEffect(() => {
    boxRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    nameRef.current?.focus({ preventScroll: true });
  }, []);

  function setField(key, value) {
    if (!saving) setForm((prev) => ({ ...prev, [key]: value }));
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

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    if (form.name.trim().length < 2) {
      setError("Enter the vendor name.");
      nameRef.current?.focus();
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await adminFetch(vendor ? `/admin/vendors/${vendor.id}` : "/admin/vendors", {
        method: vendor ? "PATCH" : "POST",
        body: JSON.stringify({ name: form.name, phone: form.phone, address: form.address, cards: form.cards }),
      });
      onSaved(res.vendor, !vendor);
    } catch (err) {
      setError(err.status ? err.message : "Not saved. Check your internet and try again.");
    } finally {
      setSaving(false);
    }
  }

  const photoButton =
    "flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition focus-within:ring-2 focus-within:ring-indigo-300";

  return (
    <div ref={boxRef} className="scroll-mt-16 lg:scroll-mt-20">
      <Card className="mb-4 ring-2 ring-indigo-100">
        <form noValidate onSubmit={save}>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 pl-4 pr-2">
            <h2 className="text-base font-semibold text-slate-900">{vendor ? `Edit ${vendor.name}` : "Add vendor"}</h2>
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              aria-label="Close form"
              className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-slate-500 hover:bg-slate-100 disabled:opacity-40"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 p-3 sm:grid-cols-2 sm:p-4">
            <AdminField label="Vendor name *">
              <AdminInput
                ref={nameRef}
                className="h-12 rounded-xl text-base"
                value={form.name}
                onChange={(event) => setField("name", event.target.value)}
                placeholder="e.g. Ali Toys, Shah Alam Market"
                maxLength={80}
                autoComplete="off"
                autoCapitalize="words"
              />
            </AdminField>
            <AdminField label="Phone number">
              <AdminInput
                className="h-12 rounded-xl text-base"
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={(event) => setField("phone", event.target.value)}
                placeholder="03XX XXXXXXX"
                maxLength={20}
                autoComplete="off"
              />
            </AdminField>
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

            <div className="sm:col-span-2">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Visiting card photos</p>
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
            </div>

            {vendor?.productCount > 1 ? (
              <p className="text-xs text-amber-700 sm:col-span-2">
                This vendor is on {vendor.productCount} products. Changes show on all of them; each product keeps its own
                price and stock.
              </p>
            ) : null}
          </div>

          <div className="rounded-b-xl border-t border-slate-100 bg-white px-3 py-3 sm:px-4">
            {error ? (
              <p role="alert" className="mb-2 text-sm font-medium text-rose-600">
                {error}
              </p>
            ) : null}
            <div className="flex gap-2 sm:justify-end">
              <AdminButton type="button" variant="secondary" onClick={onCancel} disabled={busy} className="h-12 flex-1 rounded-xl sm:flex-none sm:px-5">
                Cancel
              </AdminButton>
              <AdminButton type="submit" disabled={busy} className="h-12 flex-1 rounded-xl sm:flex-none sm:px-8">
                {saving ? "Saving…" : uploading ? "Uploading photo…" : vendor ? "Save changes" : "Add vendor"}
              </AdminButton>
            </div>
          </div>
        </form>
      </Card>
    </div>
  );
}
