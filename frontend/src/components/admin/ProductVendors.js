"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, MapPin, MessageCircle, Pencil, Phone, Plus, Trash2, Users } from "@/components/icons";
import { readVendorDraft, VendorForm } from "@/components/admin/VendorForm";
import { Card } from "@/components/admin/ui";
import { adminFetch, formatMoney } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { whatsappChatUrl } from "@/lib/phone";
import { confirmAction, notify } from "@/components/admin/dialogs";
import { useAdminCrumb } from "@/lib/adminCrumbs";

function StockBadge({ stock }) {
  const [text, tone] =
    stock == null
      ? ["Stock not known", "bg-slate-100 text-slate-600"]
      : stock === 0
        ? ["Out of stock", "bg-rose-50 text-rose-700"]
        : [`${stock.toLocaleString("en-PK")} in stock`, "bg-emerald-50 text-emerald-700"];
  return <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", tone)}>{text}</span>;
}

function VendorCard({ link, cheapest, busy, onEdit, onRemove }) {
  const { vendor } = link;
  const whatsapp = whatsappChatUrl(vendor.phone);
  const action =
    "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-2.5 text-sm sm:px-3.5 font-semibold transition disabled:opacity-50";

  return (
    <li>
      <Card className="p-3 sm:p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words text-base font-semibold text-slate-900">{vendor.name}</h2>
          <StockBadge stock={link.stock} />
        </div>
        {link.price != null ? (
          <p className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-lg font-semibold tabular-nums text-slate-900">{formatMoney(link.price)}</span>
            {cheapest ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">Lowest price</span>
            ) : null}
          </p>
        ) : null}
        {vendor.phone ? <p className="mt-1 text-sm tabular-nums text-slate-600">{vendor.phone}</p> : null}
        {vendor.address ? (
          <p className="mt-1 flex gap-1.5 text-sm text-slate-600">
            <MapPin size={15} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="min-w-0 whitespace-pre-line break-words">{vendor.address}</span>
          </p>
        ) : null}
        {vendor.cards.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {vendor.cards.map((card, index) => (
              <a
                key={card.url}
                href={card.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open visiting card ${index + 1} of ${vendor.name}`}
                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.url} alt="" loading="lazy" className="h-20 w-28 object-cover" />
              </a>
            ))}
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {vendor.phone ? (
            <a href={`tel:${vendor.phone.replace(/[^\d+]/g, "")}`} className={cn(action, "border-indigo-200 bg-indigo-50 text-indigo-700")}>
              <Phone size={16} aria-hidden="true" />
              Call
            </a>
          ) : null}
          {whatsapp ? (
            <a href={whatsapp} target="_blank" rel="noreferrer" className={cn(action, "border-emerald-200 bg-emerald-50 text-emerald-700")}>
              <MessageCircle size={16} aria-hidden="true" />
              WhatsApp
            </a>
          ) : null}
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={onEdit}
              disabled={busy}
              aria-label={`Edit ${vendor.name}`}
              className={cn(action, "w-11 border-slate-200 bg-white px-0 text-slate-700 hover:bg-slate-50")}
            >
              <Pencil size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onRemove}
              disabled={busy}
              aria-label={`Remove ${vendor.name}`}
              className={cn(action, "w-11 border-rose-200 bg-white px-0 text-rose-600 hover:bg-rose-50")}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </Card>
    </li>
  );
}

/** All vendors that sell one product. Built for quick use on a phone at the market. */
export function ProductVendors({ productId }) {
  const [product, setProduct] = useState(null);
  const [links, setLinks] = useState([]);
  const [saved, setSaved] = useState([]);
  /** "" = closed, "new" = adding, otherwise the id being edited. */
  const [editing, setEditing] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useAdminCrumb(product?.title || "");

  useEffect(() => {
    let alive = true;
    adminFetch(`/admin/products/${productId}/vendors`)
      .then((data) => {
        if (!alive) return;
        setProduct(data.product);
        setLinks(data.vendors);
        if (!data.vendors.length || readVendorDraft(productId)) setEditing("new");
      })
      .catch((err) => {
        if (alive) setError(err.message);
      });
    // Only powers the "already saved" shortcuts, so a failure here is not shown.
    adminFetch("/admin/vendors")
      .then((data) => {
        if (alive) setSaved(data.vendors);
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, [productId]);

  function open(id) {
    setNotice("");
    setError("");
    setEditing(id);
  }

  function onSaved(link, addAnother) {
    setLinks((prev) =>
      prev.some((item) => item.id === link.id)
        ? prev.map((item) => (item.id === link.id ? link : item))
        : [link, ...prev]
    );
    setSaved((prev) => [link.vendor, ...prev.filter((item) => item.id !== link.vendor.id)]);
    setNotice(`${link.vendor.name} saved.`);
    setEditing(addAnother ? "new" : "");
  }

  async function remove(link) {
    const ok = await confirmAction({
      title: "Remove this vendor from the product?",
      detail: link.vendor.name,
      content: "The vendor itself stays saved in Vendors.",
      okText: "Remove",
    });
    if (!ok) return;
    setBusyId(link.id);
    setError("");
    setNotice("");
    try {
      await adminFetch(`/admin/product-vendors/${link.id}`, { method: "DELETE" });
      setLinks((prev) => prev.filter((item) => item.id !== link.id));
      notify.success(`${link.vendor.name} removed`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId("");
    }
  }

  const back = (
    <Link
      href="/admin/products"
      className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600"
    >
      <ArrowLeft size={16} aria-hidden="true" />
      Products
    </Link>
  );

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl">
        {back}
        <p className={cn("text-sm", error ? "text-rose-600" : "text-slate-500")}>{error || "Loading vendors…"}</p>
      </div>
    );
  }

  const linkedIds = new Set(links.map((link) => link.vendor.id));
  const totalStock = links.reduce((sum, link) => sum + (link.stock || 0), 0);
  const prices = links.map((link) => link.price).filter((price) => price != null);
  // With a single price there is nothing to compare.
  const lowestPrice = prices.length > 1 ? Math.min(...prices) : null;
  const editingLink = links.find((link) => link.id === editing) || null;

  return (
    <div className="mx-auto max-w-3xl">
      {back}
      <div className="mb-4 flex items-center gap-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.image} alt="" className="h-full w-full object-cover" />
          ) : null}
        </div>
        <div className="min-w-0">
          <h1 className="line-clamp-2 text-lg font-semibold leading-snug text-slate-900">{product.title}</h1>
          <p className="text-sm text-slate-500">
            {links.length} vendor{links.length === 1 ? "" : "s"} · {totalStock.toLocaleString("en-PK")} in stock
          </p>
        </div>
      </div>

      {notice ? (
        <p role="status" className="mb-3 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-800">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mb-3 rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-semibold text-rose-700">
          {error}
        </p>
      ) : null}

      {editing === "new" || editingLink ? (
        <VendorForm
          key={editing}
          productId={productId}
          link={editingLink}
          savedVendors={saved.filter((vendor) => !linkedIds.has(vendor.id))}
          onSaved={onSaved}
          onCancel={() => setEditing("")}
        />
      ) : (
        <button
          type="button"
          onClick={() => open("new")}
          className="mb-4 flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 text-base font-semibold text-white shadow-sm hover:bg-indigo-500"
        >
          <Plus size={20} aria-hidden="true" />
          Add vendor
        </button>
      )}

      {links.length ? (
        <ul className="grid gap-3">
          {links
            .filter((link) => link.id !== editing)
            .map((link) => (
              <VendorCard
                key={link.id}
                link={link}
                cheapest={lowestPrice != null && link.price === lowestPrice}
                busy={busyId === link.id}
                onEdit={() => open(link.id)}
                onRemove={() => remove(link)}
              />
            ))}
        </ul>
      ) : editing ? null : (
        <p className="flex flex-col items-center gap-2 py-8 text-center text-sm text-slate-500">
          <Users size={24} className="text-slate-300" aria-hidden="true" />
          No vendors yet.
        </p>
      )}
    </div>
  );
}
