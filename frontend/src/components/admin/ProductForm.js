"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, X } from "@/components/icons";
import { adminFetch, adminMutate, slugify } from "@/lib/admin";
import {
  AdminButton,
  AdminField,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  Card,
} from "@/components/admin/ui";
import { ProductMediaFields } from "@/components/admin/ProductMediaFields";
import { ProductCreateVendor, vendorPayload, vendorTouched } from "@/components/admin/ProductCreateVendor";
import { writeVendorDraft } from "@/components/admin/VendorForm";
import { PricingCalculator, pricingFormFields, pricingPayload } from "@/components/admin/PricingCalculator";
import { useAdminCrumb } from "@/lib/adminCrumbs";
import { SEO_RULES, seoHealth, wordCount } from "@/lib/seoHealth";

function emptyForm() {
  return {
    title: "",
    slug: "",
    sku: "",
    description: "",
    highlights: "",
    price: "",
    salePrice: "",
    stock: "10",
    brand: "",
    departmentId: "",
    categoryId: "",
    subcategoryId: "",
    extraCategoryIds: [],
    audience: [],
    ageBands: [],
    status: "active",
    isNew: true,
    isFeatured: false,
    fragile: false,
    images: [],
    videos: [],
    tags: "",
    seoTitle: "",
    seoDescription: "",
    ...pricingFormFields(null),
    hadPricing: false,
  };
}

/** One selling point per line, at most 8 (the product page lists them under the price). */
function parseHighlights(text) {
  return String(text || "")
    .split("\n")
    .map((line) => line.replace(/^[\s•*-]+/, "").trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 8);
}

const READY_LOOK = {
  good: { box: "border-emerald-200 bg-emerald-50/60", text: "text-emerald-800", bar: "bg-emerald-500", label: "Ready for Google" },
  improve: { box: "border-amber-200 bg-amber-50/60", text: "text-amber-800", bar: "bg-amber-500", label: "Needs a little work" },
  weak: { box: "border-rose-200 bg-rose-50/60", text: "text-rose-800", bar: "bg-rose-500", label: "Too thin for Google" },
};

/** Live "is this page good enough for Google" checklist, from what is typed in the form right now. */
function GoogleReadinessPanel({ form, copiedFrom }) {
  const health = seoHealth(
    { title: form.title, description: form.description, highlights: parseHighlights(form.highlights), images: form.images || [] },
    { copiedFrom }
  );
  const look = READY_LOOK[health.level];
  return (
    <div id="google" data-google-panel={health.level} className={`scroll-mt-24 rounded-xl border p-3 sm:p-4 ${look.box}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={`flex items-center gap-1.5 text-sm font-semibold ${look.text}`}>
          {health.level === "good" ? <CheckCircle2 size={16} aria-hidden="true" /> : <AlertTriangle size={16} aria-hidden="true" />}
          {look.label}
        </p>
        <span className={`text-xs font-semibold tabular-nums ${look.text}`} data-google-score>
          {health.score}/100
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
        <div className={`h-full rounded-full transition-all ${look.bar}`} style={{ width: `${Math.max(4, health.score)}%` }} />
      </div>
      {health.issues.length ? (
        <ul className="mt-3 grid gap-1.5" data-google-issues>
          {health.issues.map((issue) => (
            <li key={issue.key} data-issue={issue.key} className="flex gap-2 text-xs text-slate-700">
              <span
                aria-hidden="true"
                className={`mt-1 h-2 w-2 shrink-0 rounded-full ${issue.level === "weak" ? "bg-rose-500" : "bg-amber-500"}`}
              />
              <span>{issue.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-slate-700">
          Description, photos and highlights are all there, so Google is far more likely to index this page.
        </p>
      )}
      <p className="mt-3 text-[11px] text-slate-500">
        Google leaves out pages that look thin or copied from another page. Updates as you type.
      </p>
    </div>
  );
}

/** "Remote Control Truck, gift for kids ,, " → ["remote control truck", "gift for kids"] */
function parseTags(text) {
  const seen = new Set();
  return String(text || "")
    .split(/[,\n]/)
    .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, " "))
    .filter((tag) => tag && tag.length <= 60 && !seen.has(tag) && seen.add(tag))
    .slice(0, 30);
}

function CharCount({ value, ideal }) {
  const length = String(value || "").length;
  const over = length > ideal;
  return (
    <span className={over ? "font-semibold text-amber-600" : "text-slate-400"}>
      {length}/{ideal}
      {over ? " · Google may cut this off" : ""}
    </span>
  );
}

export function ProductForm({ productId = null }) {
  const router = useRouter();
  const pathname = usePathname();
  const [options, setOptions] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [slugTouched, setSlugTouched] = useState(Boolean(productId));
  /** Optional vendor, only on "Add product" (null = box closed). Saved right after the product. */
  const [vendor, setVendor] = useState(null);
  const [vendorUploading, setVendorUploading] = useState(false);
  /** Saved name, for the breadcrumb (not the text being typed). */
  const [loadedTitle, setLoadedTitle] = useState("");
  // Title of another product with the same description, as the server found it when the form loaded.
  const [copiedFrom, setCopiedFrom] = useState("");
  const [loadedDescription, setLoadedDescription] = useState("");
  useAdminCrumb(productId ? loadedTitle : "");

  useEffect(() => {
    let alive = true;
    adminFetch("/admin/catalog-options")
      .then((data) => {
        if (alive) setOptions(data);
      })
      .catch((err) => {
        if (alive) setError(err.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Soft-nav / back-forward can restore a stuck "Saving…" create form — always reset create mode.
  useEffect(() => {
    if (productId) return;
    setForm(emptyForm());
    setVendor(null);
    setPending(false);
    setError("");
    setSlugTouched(false);
  }, [productId, pathname]);

  useEffect(() => {
    if (!productId) return;
    let alive = true;
    setPending(false);
    setError("");
    adminFetch(`/admin/products/${productId}`)
      .then(({ product, seoCopiedFrom: copied }) => {
        if (!alive) return;
        setLoadedTitle(product.title || "");
        setCopiedFrom(copied || "");
        setLoadedDescription(product.description || "");
        setForm({
          title: product.title || "",
          slug: product.slug || "",
          sku: product.sku || "",
          description: product.description || "",
          highlights: (product.highlights || []).join("\n"),
          price: String(product.price ?? ""),
          salePrice: product.salePrice != null ? String(product.salePrice) : "",
          stock: String(product.stock ?? 0),
          brand: product.brand || "",
          departmentId: product.departmentId || "",
          categoryId: product.categoryId || "",
          subcategoryId: product.subcategoryId || "",
          extraCategoryIds: product.extraCategoryIds || [],
          audience: product.audience || [],
          ageBands: product.ageBands || [],
          status: product.status || "active",
          isNew: !!product.isNew,
          isFeatured: !!product.isFeatured,
          fragile: !!product.fragile,
          images: product.images || [],
          videos: product.videos || [],
          tags: (product.tags || []).join(", "),
          seoTitle: product.seo?.title || "",
          seoDescription: product.seo?.description || "",
          ...pricingFormFields(product.pricing),
          hadPricing: Number(product.pricing?.buyingPrice) > 0,
        });
        setSlugTouched(true);
        // The "Google" badge links here with #google; the panel only exists once the product has loaded.
        if (window.location.hash === "#google") {
          window.setTimeout(() => document.getElementById("google")?.scrollIntoView({ block: "start" }), 80);
        }
      })
      .catch((err) => {
        if (alive) setError(err.message);
      });
    return () => {
      alive = false;
    };
  }, [productId]);

  const parentCategories = useMemo(() => {
    const list = options?.categories || [];
    return list.filter((item) => !item.parentId && (!form.departmentId || item.departmentId === form.departmentId));
  }, [options, form.departmentId]);

  const subcategories = useMemo(() => {
    const list = options?.categories || [];
    if (!form.categoryId) return [];
    return list.filter((item) => item.parentId === form.categoryId);
  }, [options, form.categoryId]);

  /** Places a product can also be listed: every category without subcategories, grouped by its parent. */
  const extraGroups = useMemo(() => {
    const list = (options?.categories || []).filter((item) => item.departmentId === form.departmentId);
    return list
      .filter((item) => !item.parentId)
      .map((parent) => {
        const children = list.filter((item) => item.parentId === parent.id);
        return { id: parent.id, name: parent.name, items: children.some((item) => item.active) ? children : [parent, ...children] };
      });
  }, [options, form.departmentId]);

  const mainCategoryId = form.subcategoryId || form.categoryId;
  const extraCategories = extraGroups
    .flatMap((group) => group.items)
    .filter((item) => item.id !== mainCategoryId && form.extraCategoryIds.includes(item.id));

  function setField(key, value) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugTouched) next.slug = slugify(value);
      if (key === "departmentId") {
        next.categoryId = "";
        next.subcategoryId = "";
        next.extraCategoryIds = [];
      }
      if (key === "categoryId") next.subcategoryId = "";
      return next;
    });
  }

  function toggleList(key, value) {
    setForm((prev) => {
      const list = new Set(prev[key] || []);
      if (list.has(value)) list.delete(value);
      else list.add(value);
      return { ...prev, [key]: [...list] };
    });
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (pending) return;
    const withVendor = !productId && vendorTouched(vendor);
    if (withVendor && vendorUploading) {
      setError("Wait for the visiting card photo to finish uploading.");
      return;
    }
    if (withVendor && vendor.name.trim().length < 2) {
      setError("Enter the vendor name, or tap Remove on the vendor box.");
      return;
    }
    setPending(true);
    setError("");
    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      sku: form.sku.trim() || undefined,
      description: form.description.trim(),
      highlights: parseHighlights(form.highlights),
      price: Number(form.price),
      salePrice: form.salePrice === "" ? null : Number(form.salePrice),
      stock: Number(form.stock) || 0,
      brand: form.brand.trim(),
      departmentId: form.departmentId,
      categoryId: form.categoryId,
      subcategoryId: form.subcategoryId || null,
      // Without the category list we can't tell what is still valid, so leave the saved ones alone.
      extraCategoryIds: options ? extraCategories.map((item) => item.id) : undefined,
      audience: form.audience,
      ageBands: form.ageBands,
      status: form.status,
      isNew: form.isNew,
      isFeatured: form.isFeatured,
      fragile: form.fragile,
      images: form.images?.length
        ? form.images.map((item) => ({ url: item.url, alt: item.alt || form.title }))
        : [{ url: `/art/${form.slug || "product"}.svg`, alt: form.title }],
      videos: (form.videos || []).map((item) => ({ url: item.url, alt: item.alt || form.title })),
      tags: parseTags(form.tags),
      seo: { title: form.seoTitle.trim(), description: form.seoDescription.trim() },
      pricing: pricingPayload(form, form.hadPricing),
    };

    try {
      if (productId) {
        await adminMutate(
          `/admin/products/${productId}`,
          { method: "PATCH", body: JSON.stringify(payload) },
          ["products", "home", "departments", `product:${payload.slug}`]
        );
      } else {
        const created = await adminMutate(
          "/admin/products",
          { method: "POST", body: JSON.stringify(payload) },
          ["products", "home", "departments", `product:${payload.slug}`]
        );
        const newId = created?.product?.id;
        if (withVendor && newId) {
          try {
            await adminFetch(`/admin/products/${newId}/vendors`, {
              method: "POST",
              body: JSON.stringify(vendorPayload(vendor)),
            });
          } catch {
            // The product is saved. Keep the vendor as a draft so the vendor page opens with it filled in.
            writeVendorDraft(newId, vendor);
            router.push(`/admin/products/${newId}/vendors`);
            return;
          }
        }
        setForm(emptyForm());
        setVendor(null);
        setSlugTouched(false);
      }
      router.push("/admin/products");
      router.refresh();
    } catch (err) {
      setError(err.message || "Could not save product.");
    } finally {
      setPending(false);
    }
  }

  if (!options && !error) return <p className="text-sm text-slate-500">Loading form…</p>;

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4">
      <Card className="grid grid-cols-2 gap-3 p-3 sm:gap-4 sm:p-4">
        <AdminField label="Title" className="col-span-2 md:col-span-1">
          <AdminInput value={form.title} onChange={(e) => setField("title", e.target.value)} required />
        </AdminField>
        <AdminField label="Slug" className="col-span-2 md:col-span-1">
          <AdminInput
            value={form.slug}
            onChange={(e) => {
              setSlugTouched(true);
              setField("slug", e.target.value);
            }}
            required
          />
        </AdminField>
        <AdminField label="Price (Rs)">
          <AdminInput type="number" inputMode="numeric" min="1" value={form.price} onChange={(e) => setField("price", e.target.value)} required />
        </AdminField>
        <AdminField label="Sale price">
          <AdminInput type="number" inputMode="numeric" min="0" value={form.salePrice} onChange={(e) => setField("salePrice", e.target.value)} />
        </AdminField>
        <PricingCalculator form={form} setField={setField} />
        <AdminField label="Stock">
          <AdminInput type="number" inputMode="numeric" min="0" value={form.stock} onChange={(e) => setField("stock", e.target.value)} />
        </AdminField>
        <AdminField label="Brand">
          <AdminInput value={form.brand} onChange={(e) => setField("brand", e.target.value)} />
        </AdminField>
        <AdminField label="Department" className="col-span-2 md:col-span-1">
          <AdminSelect value={form.departmentId} onChange={(e) => setField("departmentId", e.target.value)} required>
            <option value="">Select…</option>
            {(options?.departments || []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
        <AdminField label="Category" className="col-span-2 md:col-span-1">
          <AdminSelect value={form.categoryId} onChange={(e) => setField("categoryId", e.target.value)} required>
            <option value="">Select…</option>
            {parentCategories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.emoji ? `${item.emoji} ` : ""}
                {item.name}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
        <AdminField label="Subcategory" className="col-span-2 md:col-span-1">
          <AdminSelect
            value={form.subcategoryId}
            onChange={(e) => setField("subcategoryId", e.target.value)}
            required={subcategories.length > 0}
            disabled={!form.categoryId || subcategories.length === 0}
          >
            <option value="">{subcategories.length ? "Select subcategory…" : "No subcategories"}</option>
            {subcategories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.emoji ? `${item.emoji} ` : ""}
                {item.name}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
        {form.departmentId ? (
          <div className="col-span-2">
            <AdminField label="Also show in (optional)">
              <AdminSelect
                value=""
                onChange={(e) => {
                  if (e.target.value) toggleList("extraCategoryIds", e.target.value);
                }}
              >
                <option value="">Add another category…</option>
                {extraGroups.map((group) => {
                  const items = group.items.filter(
                    (item) => item.id !== mainCategoryId && !form.extraCategoryIds.includes(item.id)
                  );
                  return items.length ? (
                    <optgroup key={group.id} label={group.name}>
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.emoji ? `${item.emoji} ` : ""}
                          {item.name}
                          {item.effectiveRule ? " (fills itself)" : ""}
                        </option>
                      ))}
                    </optgroup>
                  ) : null;
                })}
              </AdminSelect>
            </AdminField>
            {extraCategories.length ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {extraCategories.map((item) => (
                  <li key={item.id} className="max-w-full">
                    <button
                      type="button"
                      onClick={() => toggleList("extraCategoryIds", item.id)}
                      aria-label={`Remove from ${item.name}`}
                      className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg bg-indigo-50 px-3 py-1.5 text-left text-sm font-semibold text-indigo-700 lg:min-h-0 lg:text-xs"
                    >
                      <span className="min-w-0 break-words">
                        {item.emoji ? `${item.emoji} ` : ""}
                        {item.name}
                      </span>
                      <X aria-hidden="true" size={14} className="shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-1.5 text-xs text-slate-500">
              Use this when a toy fits two places, like a flying car in RC Cars and Drones. Categories marked
              &ldquo;fills itself&rdquo; use the audience, age and price you set, so you don&apos;t need to add them.
            </p>
          </div>
        ) : null}
        <AdminField label="Status">
          <AdminSelect value={form.status} onChange={(e) => setField("status", e.target.value)}>
            <option value="active">Visible on store</option>
            <option value="draft">Hidden from store</option>
            <option value="archived">Archived</option>
          </AdminSelect>
        </AdminField>
        <AdminField label="SKU">
          <AdminInput value={form.sku} onChange={(e) => setField("sku", e.target.value)} />
        </AdminField>
        <ProductMediaFields
          images={form.images || []}
          videos={form.videos || []}
          disabled={pending}
          onChange={({ images, videos }) => setForm((prev) => ({ ...prev, images, videos }))}
        />
        <AdminField label="Description" className="col-span-2">
          <AdminTextarea value={form.description} onChange={(e) => setField("description", e.target.value)} rows={6} />
          <p className="mt-1 text-[11px] text-slate-500" data-word-count>
            {wordCount(form.description)} words · aim for {SEO_RULES.goodWords}+: what it does, age, size, material, battery,
            what is in the box.
          </p>
        </AdminField>
        <AdminField label="Highlights (one per line, up to 8)" className="col-span-2">
          <AdminTextarea
            value={form.highlights}
            onChange={(e) => setField("highlights", e.target.value)}
            rows={4}
            placeholder={"Rechargeable battery, 30 minutes of play\nWorks on floor, carpet and grass\nFor ages 6 and up"}
          />
          <p className="mt-1 text-[11px] text-slate-500" data-highlight-count>
            Short selling points shown under the price. {parseHighlights(form.highlights).length} / 8
          </p>
        </AdminField>
      </Card>

      <Card className="grid grid-cols-1 gap-4 p-3 sm:p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Google &amp; search</p>
          <p className="text-xs text-slate-500">
            Shoppers never see these as a list. They decide the Google title and snippet, and help store search and
            &ldquo;Related toys&rdquo;. Leave SEO fields empty to build them from the title and price automatically.
          </p>
        </div>
        <GoogleReadinessPanel
          form={form}
          copiedFrom={form.description === loadedDescription ? copiedFrom : ""}
        />
        <AdminField label="SEO title">
          <AdminInput
            value={form.seoTitle}
            onChange={(e) => setField("seoTitle", e.target.value)}
            placeholder="5-in-1 Smart Remote Control Mini Bus for Kids | Masti Mall Pakistan"
            maxLength={120}
          />
          <p className="mt-1 text-[11px]">
            <CharCount value={form.seoTitle} ideal={60} />
          </p>
        </AdminField>
        <AdminField label="SEO description">
          <AdminTextarea
            value={form.seoDescription}
            onChange={(e) => setField("seoDescription", e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="Buy the 5-in-1 smart RC mini bus online in Pakistan. Line-follow mode, USB charging. Cash on delivery."
          />
          <p className="mt-1 text-[11px]">
            <CharCount value={form.seoDescription} ideal={160} />
          </p>
        </AdminField>
        <AdminField label="Tags (comma separated)">
          <AdminTextarea
            value={form.tags}
            onChange={(e) => setField("tags", e.target.value)}
            rows={2}
            placeholder="remote control bus, self-driving toy car, line follow car, smart RC car, gift for kids"
          />
          {parseTags(form.tags).length ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {parseTags(form.tags).map((tag) => (
                <span key={tag} className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </AdminField>
      </Card>

      <Card className="grid grid-cols-1 gap-4 p-3 sm:p-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Audience</p>
          <div className="flex flex-wrap gap-2">
            {(options?.audiences || []).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleList("audience", item)}
                className={`min-h-11 min-w-11 rounded-lg px-3 py-1.5 text-sm font-semibold lg:min-h-0 lg:min-w-0 lg:text-xs ${
                  form.audience.includes(item) ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Age bands</p>
          <div className="flex flex-wrap gap-2">
            {(options?.ageBands || []).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleList("ageBands", item)}
                className={`min-h-11 min-w-11 rounded-lg px-3 py-1.5 text-sm font-semibold lg:min-h-0 lg:min-w-0 lg:text-xs ${
                  form.ageBands.includes(item) ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-700">
          <label className="inline-flex min-h-11 items-center gap-2 lg:min-h-0">
            <input type="checkbox" checked={form.isNew} onChange={(e) => setField("isNew", e.target.checked)} />
            New
          </label>
          <label className="inline-flex min-h-11 items-center gap-2 lg:min-h-0">
            <input type="checkbox" checked={form.isFeatured} onChange={(e) => setField("isFeatured", e.target.checked)} />
            Featured
          </label>
          <label className="inline-flex min-h-11 items-center gap-2 lg:min-h-0">
            <input type="checkbox" checked={form.fragile} onChange={(e) => setField("fragile", e.target.checked)} />
            Fragile
          </label>
        </div>
      </Card>

      {productId ? null : (
        <ProductCreateVendor value={vendor} onChange={setVendor} onUploading={setVendorUploading} disabled={pending} />
      )}

      {/* Phone: Save stays on screen, so a quick price or stock change needs no scrolling to the end. */}
      <div className="sticky bottom-[var(--admin-bar)] z-10 -mx-3 border-t border-slate-200 bg-white px-3 py-2 sm:-mx-4 sm:px-4 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        {error ? (
          <p role="alert" className="mb-2 text-sm text-rose-600 lg:mb-4">
            {error}
          </p>
        ) : null}
        <div className="flex gap-2">
        <AdminButton type="submit" disabled={pending} className="flex-1 lg:flex-none">
          {pending ? "Saving…" : productId ? "Save changes" : "Create product"}
        </AdminButton>
        <AdminButton type="button" variant="secondary" disabled={pending} onClick={() => router.push("/admin/products")}>
          Cancel
        </AdminButton>
        </div>
      </div>
    </form>
  );
}
