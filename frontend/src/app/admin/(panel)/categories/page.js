"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Pencil, Plus, Trash2 } from "@/components/icons";
import { adminFetch, adminMutate, slugify } from "@/lib/admin";
import { cn } from "@/lib/cn";
import { ImageField } from "@/components/admin/ImageField";
import { SortableList } from "@/components/admin/SortableList";
import {
  AdminButton,
  AdminField,
  AdminInput,
  AdminSelect,
  Card,
  PageHeader,
} from "@/components/admin/ui";
import { confirmAction, notify } from "@/components/admin/dialogs";

const EmojiPicker = dynamic(() => import("emoji-picker-react"), { ssr: false });

const EMPTY = {
  name: "",
  slug: "",
  departmentId: "",
  parentId: "",
  emoji: "",
  color: "#EEF0FF",
  image: "",
  active: true,
};

export default function AdminCategoriesPage() {
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  /** Phones only: the form is always visible next to the list on desktop. */
  const [formOpen, setFormOpen] = useState(false);

  function openForm() {
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function load() {
    setLoading(true);
    try {
      const [opts, data] = await Promise.all([
        adminFetch("/admin/catalog-options"),
        adminFetch("/admin/categories"),
      ]);
      setDepartments(opts.departments || []);
      setCategories(data.categories || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const parents = useMemo(
    () => categories.filter((item) => !item.parentId && (!editingId || item.id !== editingId)),
    [categories, editingId]
  );

  const tree = useMemo(() => {
    const tops = categories.filter((item) => !item.parentId).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
    return tops.map((parent) => ({
      ...parent,
      children: categories
        .filter((item) => item.parentId === parent.id)
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)),
    }));
  }, [categories]);

  /** Top-level categories grouped by department: drag and drop only reorders within one group. */
  const groups = useMemo(() => {
    const known = departments.map((dept) => ({
      id: dept.id,
      name: dept.name,
      items: tree.filter((item) => item.departmentId === dept.id),
    }));
    const knownIds = new Set(departments.map((dept) => dept.id));
    const orphans = tree.filter((item) => !knownIds.has(item.departmentId));
    if (orphans.length) known.push({ id: "other", name: "Other", items: orphans });
    return known.filter((group) => group.items.length);
  }, [departments, tree]);

  const [savingOrder, setSavingOrder] = useState(false);

  async function saveOrder(ids) {
    const position = new Map(ids.map((id, index) => [id, (index + 1) * 10]));
    const previous = categories;
    setCategories((list) => list.map((item) => (position.has(item.id) ? { ...item, order: position.get(item.id) } : item)));
    setSavingOrder(true);
    setError("");
    try {
      await adminMutate(
        "/admin/categories/reorder",
        { method: "POST", body: JSON.stringify({ ids }) },
        ["departments", "products", "home"]
      );
    } catch (err) {
      setCategories(previous);
      setError(err.message || "Could not save the new order.");
    } finally {
      setSavingOrder(false);
    }
  }

  function resetForm() {
    setForm(EMPTY);
    setEditingId(null);
    setSlugTouched(false);
    setPickerOpen(false);
    setFormOpen(false);
    setError("");
  }

  function startEdit(item) {
    setEditingId(item.id);
    setForm({
      name: item.name || "",
      slug: item.slug || "",
      departmentId: item.departmentId || "",
      parentId: item.parentId || "",
      emoji: item.emoji || "",
      color: item.color || "#EEF0FF",
      image: item.image?.url || "",
      active: item.active !== false,
    });
    setSlugTouched(true);
    setPickerOpen(false);
    setError("");
    openForm();
  }

  function setField(key, value) {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "name" && !slugTouched) next.slug = slugify(value);
      if (key === "departmentId") next.parentId = "";
      return next;
    });
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (pending || uploading) return;
    setPending(true);
    setError("");
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      departmentId: form.departmentId,
      parentId: form.parentId || null,
      emoji: form.emoji || "",
      color: form.color || "#EEF0FF",
      image: { url: form.image, alt: form.name.trim() },
      active: !!form.active,
    };
    try {
      if (editingId) {
        await adminMutate(`/admin/categories/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        }, ["departments", "products", "home"]);
      } else {
        await adminMutate("/admin/categories", {
          method: "POST",
          body: JSON.stringify(payload),
        }, ["departments", "products", "home"]);
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err.message || "Could not save category.");
    } finally {
      setPending(false);
    }
  }

  async function onDelete(item) {
    const ok = await confirmAction({
      title: "Delete this category?",
      detail: item.name,
      content: "This cannot be undone.",
      okText: "Delete",
    });
    if (!ok) return;
    setError("");
    try {
      await adminMutate(`/admin/categories/${item.id}`, { method: "DELETE" }, ["departments", "products", "home"]);
      if (editingId === item.id) resetForm();
      notify.success(`“${item.name}” deleted`);
      await load();
    } catch (err) {
      setError(err.message || "Could not delete category.");
    }
  }

  const parentChoices = parents.filter((item) => !form.departmentId || item.departmentId === form.departmentId);

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Create parent categories and subcategories with emojis for the store menu."
        actions={
          editingId ? (
            <AdminButton type="button" variant="secondary" onClick={resetForm}>
              Cancel edit
            </AdminButton>
          ) : formOpen ? (
            <AdminButton type="button" variant="secondary" className="lg:hidden" onClick={resetForm}>
              Close form
            </AdminButton>
          ) : (
            <AdminButton type="button" className="lg:hidden" onClick={openForm}>
              <Plus size={16} aria-hidden="true" />
              Add category
            </AdminButton>
          )
        }
      />

      {error && !formOpen ? <p className="mb-3 text-sm text-rose-600 lg:hidden">{error}</p> : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-5">
        <Card className={cn("p-3 sm:p-4", !formOpen && "hidden lg:block")}>
          <p className="text-sm font-semibold text-slate-900">{editingId ? "Edit category" : "Add category"}</p>
          <form onSubmit={onSubmit} className="mt-3 grid grid-cols-1 gap-3">
            <AdminField label="Name">
              <AdminInput value={form.name} onChange={(e) => setField("name", e.target.value)} required />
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
            <AdminField label="Department">
              <AdminSelect value={form.departmentId} onChange={(e) => setField("departmentId", e.target.value)} required>
                <option value="">Select…</option>
                {departments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
            <AdminField label="Parent category (optional)">
              <AdminSelect value={form.parentId} onChange={(e) => setField("parentId", e.target.value)}>
                <option value="">None — top-level category</option>
                {parentChoices.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.emoji ? `${item.emoji} ` : ""}
                    {item.name}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
            <ImageField
              key={editingId || "new"}
              label="Photo for the home page"
              hint="Square photo works best. Without one, a product photo from this category is shown, or the emoji."
              value={form.image}
              onChange={(url) => setField("image", url)}
              onBusy={setUploading}
              maxSide={600}
              shape="circle"
            />
            <AdminField label="Emoji">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickerOpen((open) => !open)}
                  className="grid h-11 w-12 shrink-0 place-items-center lg:h-10 rounded-lg border border-slate-200 bg-slate-50 text-xl"
                  aria-label="Pick emoji"
                >
                  {form.emoji || "＋"}
                </button>
                <AdminInput
                  value={form.emoji}
                  onChange={(e) => setField("emoji", e.target.value)}
                  placeholder="Pick or paste emoji"
                />
                {form.emoji ? (
                  <AdminButton type="button" variant="secondary" onClick={() => setField("emoji", "")}>
                    Clear
                  </AdminButton>
                ) : null}
              </div>
              {pickerOpen ? (
                <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
                  <EmojiPicker
                    width="100%"
                    height={320}
                    onEmojiClick={(emojiData) => {
                      setField("emoji", emojiData.emoji);
                      setPickerOpen(false);
                    }}
                    previewConfig={{ showPreview: false }}
                  />
                </div>
              ) : null}
            </AdminField>
            <AdminField label="Color">
              <AdminInput type="color" value={form.color} onChange={(e) => setField("color", e.target.value)} />
            </AdminField>
            <label className="inline-flex min-h-11 items-center gap-2 text-sm text-slate-700 lg:min-h-0">
              <input type="checkbox" checked={form.active} onChange={(e) => setField("active", e.target.checked)} />
              Active on store
            </label>
            {error ? <p className="text-sm text-rose-600">{error}</p> : null}
            <AdminButton type="submit" disabled={pending || uploading}>
              {uploading ? "Uploading photo…" : pending ? "Saving…" : editingId ? "Save changes" : "Create category"}
            </AdminButton>
          </form>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 px-3 py-3 sm:px-4">
            <p className="text-sm font-semibold text-slate-900">Category tree</p>
            <p className="text-xs text-slate-500">
              Grab any row and drag it up or down to change its place in the store menu. On a phone, press and hold the row first.{" "}
              {savingOrder ? <span className="font-semibold text-indigo-600">Saving order…</span> : null}
            </p>
          </div>
          {loading ? <p className="p-4 text-sm text-slate-500">Loading…</p> : null}
          {!loading && !tree.length ? <p className="p-4 text-sm text-slate-500">No categories yet.</p> : null}
          {groups.map((group) => (
          <div key={group.id} className="select-none" style={{ userSelect: "none", WebkitUserSelect: "none" }}>
          <p className="border-b border-slate-100 bg-slate-50 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {group.name}
          </p>
          <SortableList
            className="divide-y divide-slate-100"
            itemClassName="px-3 py-3 sm:px-4"
            items={group.items}
            disabled={savingOrder}
            onReorder={saveOrder}
            renderItem={(parent, { handle }) => (
              <>
                <div className="flex items-center gap-2">
                  {handle}
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl text-lg"
                    style={{ background: parent.color || "#EEF0FF" }}
                  >
                    {parent.image?.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={parent.image.url} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
                    ) : (
                      parent.emoji || "📦"
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{parent.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {parent.departmentName || parent.departmentSlug} · /{parent.slug}
                      {!parent.active ? " · hidden" : ""}
                    </p>
                  </div>
                  <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 lg:h-9 lg:w-9" onClick={() => startEdit(parent)} aria-label="Edit">
                    <Pencil size={15} />
                  </button>
                  <button type="button" className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-rose-600 hover:bg-rose-50 lg:ml-0 lg:h-9 lg:w-9" onClick={() => onDelete(parent)} aria-label="Delete">
                    <Trash2 size={15} />
                  </button>
                </div>
                {parent.children?.length ? (
                  <SortableList
                    className="mt-2 space-y-1 border-l border-slate-200 pl-1 sm:pl-4"
                    itemClassName="flex items-center gap-2 rounded-lg py-0.5 pl-1 hover:bg-slate-50 sm:px-2 lg:py-1.5"
                    items={parent.children}
                    disabled={savingOrder}
                    onReorder={saveOrder}
                    renderItem={(child, { handle: childHandle }) => (
                      <>
                        {childHandle}
                        <span className="text-base">{child.emoji || "•"}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">{child.name}</p>
                          <p className="truncate text-[11px] text-slate-500">/{child.slug}</p>
                        </div>
                        <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-white lg:h-7 lg:w-7" onClick={() => startEdit(child)} aria-label="Edit subcategory">
                          <Pencil size={14} />
                        </button>
                        <button type="button" className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-rose-600 hover:bg-rose-50 lg:ml-0 lg:h-7 lg:w-7" onClick={() => onDelete(child)} aria-label="Delete subcategory">
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  />
                ) : (
                  <p className="mt-2 pl-11 text-xs text-slate-400">No subcategories yet</p>
                )}
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-1 pl-11 text-xs font-semibold text-indigo-600 lg:mt-2 lg:min-h-0"
                  onClick={() => {
                    resetForm();
                    setForm((prev) => ({
                      ...prev,
                      departmentId: parent.departmentId,
                      parentId: parent.id,
                    }));
                    openForm();
                  }}
                >
                  <Plus size={12} />
                  Add subcategory
                </button>
              </>
            )}
          />
          </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
