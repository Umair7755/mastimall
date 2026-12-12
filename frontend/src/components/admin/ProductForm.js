"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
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

function emptyForm() {
  return {
    title: "",
    slug: "",
    sku: "",
    description: "",
    price: "",
    salePrice: "",
    stock: "10",
    brand: "",
    departmentId: "",
    categoryId: "",
    subcategoryId: "",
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
  };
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
      .then(({ product }) => {
        if (!alive) return;
        setForm({
          title: product.title || "",
          slug: product.slug || "",
          sku: product.sku || "",
          description: product.description || "",
          price: String(product.price ?? ""),
          salePrice: product.salePrice != null ? String(product.salePrice) : "",
          stock: String(product.stock ?? 0),
          brand: product.brand || "",
          departmentId: product.departmentId || "",
          categoryId: product.categoryId || "",
          subcategoryId: product.subcategoryId || "",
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
        });
        setSlugTouched(true);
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

  function setField(key, value) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugTouched) next.slug = slugify(value);
      if (key === "departmentId") {
        next.categoryId = "";
        next.subcategoryId = "";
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
    setPending(true);
    setError("");
    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      sku: form.sku.trim() || undefined,
      description: form.description.trim(),
      price: Number(form.price),
      salePrice: form.salePrice === "" ? null : Number(form.salePrice),
      stock: Number(form.stock) || 0,
      brand: form.brand.trim(),
      departmentId: form.departmentId,
      categoryId: form.categoryId,
      subcategoryId: form.subcategoryId || null,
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
    };

    try {
      if (productId) {
        await adminMutate(
          `/admin/products/${productId}`,
          { method: "PATCH", body: JSON.stringify(payload) },
          ["products", "home", "departments", `product:${payload.slug}`]
        );
      } else {
        await adminMutate(
          "/admin/products",
          { method: "POST", body: JSON.stringify(payload) },
          ["products", "home", "departments", `product:${payload.slug}`]
        );
        setForm(emptyForm());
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
    <form onSubmit={onSubmit} className="grid gap-4">
      <Card className="grid gap-4 p-4 md:grid-cols-2">
        <AdminField label="Title">
          <AdminInput value={form.title} onChange={(e) => setField("title", e.target.value)} required />
        </AdminField>
        <AdminField label="Slug">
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
          <AdminInput type="number" min="1" value={form.price} onChange={(e) => setField("price", e.target.value)} required />
        </AdminField>
        <AdminField label="Sale price">
          <AdminInput type="number" min="0" value={form.salePrice} onChange={(e) => setField("salePrice", e.target.value)} />
        </AdminField>
        <AdminField label="Stock">
          <AdminInput type="number" min="0" value={form.stock} onChange={(e) => setField("stock", e.target.value)} />
        </AdminField>
        <AdminField label="Brand">
          <AdminInput value={form.brand} onChange={(e) => setField("brand", e.target.value)} />
        </AdminField>
        <AdminField label="Department">
          <AdminSelect value={form.departmentId} onChange={(e) => setField("departmentId", e.target.value)} required>
            <option value="">Select…</option>
            {(options?.departments || []).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </AdminSelect>
        </AdminField>
        <AdminField label="Category">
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
        <AdminField label="Subcategory">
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
        <AdminField label="Description" className="md:col-span-2">
          <AdminTextarea value={form.description} onChange={(e) => setField("description", e.target.value)} rows={4} />
        </AdminField>
      </Card>

      <Card className="grid gap-4 p-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Google &amp; search</p>
          <p className="text-xs text-slate-500">
            Shoppers never see these as a list. They decide the Google title and snippet, and help store search and
            &ldquo;Related toys&rdquo;. Leave SEO fields empty to build them from the title and price automatically.
          </p>
        </div>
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

      <Card className="grid gap-4 p-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Audience</p>
          <div className="flex flex-wrap gap-2">
            {(options?.audiences || []).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => toggleList("audience", item)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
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
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  form.ageBands.includes(item) ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-slate-700">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={form.isNew} onChange={(e) => setField("isNew", e.target.checked)} />
            New
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={form.isFeatured} onChange={(e) => setField("isFeatured", e.target.checked)} />
            Featured
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={form.fragile} onChange={(e) => setField("fragile", e.target.checked)} />
            Fragile
          </label>
        </div>
      </Card>

      {error ? <p className="text-sm text-rose-600">{error}</p> : null}

      <div className="flex gap-2">
        <AdminButton type="submit" disabled={pending}>
          {pending ? "Saving…" : productId ? "Save changes" : "Create product"}
        </AdminButton>
        <AdminButton type="button" variant="secondary" disabled={pending} onClick={() => router.push("/admin/products")}>
          Cancel
        </AdminButton>
      </div>
    </form>
  );
}
