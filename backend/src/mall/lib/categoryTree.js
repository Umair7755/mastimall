import { Category } from '../models/Category.js';
import { HttpError } from '../../utils/httpError.js';
import { presentCategory } from './present.js';
import { categoriesMatch } from './categoryRules.js';

/** Nest flat category docs into parent → children trees. */
export function nestCategories(categories = []) {
  const nodes = new Map();
  for (const category of categories) {
    nodes.set(String(category._id), { doc: category, children: [] });
  }
  const roots = [];
  for (const node of nodes.values()) {
    const parentId = node.doc.parent ? String(node.doc.parent._id || node.doc.parent) : '';
    if (parentId && nodes.has(parentId)) nodes.get(parentId).children.push(node);
    else roots.push(node);
  }

  function presentTree(list) {
    return list
      .sort(
        (a, b) =>
          (a.doc.order || 0) - (b.doc.order || 0) || String(a.doc.name).localeCompare(String(b.doc.name))
      )
      .map((node) => ({
        ...presentCategory(node.doc),
        parentId: node.doc.parent ? String(node.doc.parent._id || node.doc.parent) : null,
        children: presentTree(node.children),
      }));
  }

  return presentTree(roots);
}

export async function resolveProductCategoryIds(categoryId, subcategoryId) {
  const parent = await Category.findById(categoryId);
  if (!parent) throw new HttpError(400, 'Category not found');
  if (parent.parent) throw new HttpError(400, 'Please choose a top-level category first.');

  if (subcategoryId) {
    const sub = await Category.findById(subcategoryId);
    if (!sub) throw new HttpError(400, 'Subcategory not found');
    if (String(sub.parent || '') !== String(parent._id)) {
      throw new HttpError(400, 'Subcategory does not belong to the selected category.');
    }
    if (String(sub.department) !== String(parent.department)) {
      throw new HttpError(400, 'Subcategory department mismatch.');
    }
    return { category: sub._id, categoryParent: parent._id, leaf: sub, parent };
  }

  const childCount = await Category.countDocuments({ parent: parent._id, active: true });
  if (childCount > 0) {
    throw new HttpError(400, 'This category has subcategories — please choose one.');
  }
  return { category: parent._id, categoryParent: parent._id, leaf: parent, parent };
}

/** Check the "also show in" categories of a product. Same rules as the main one: same department, no subcategories. */
export async function resolveExtraCategoryIds(ids = [], { department, primary }) {
  const wanted = [...new Set(ids.map(String))].filter((id) => id !== String(primary));
  if (!wanted.length) return [];
  const [found, parents] = await Promise.all([
    Category.find({ _id: { $in: wanted } }).select('name department'),
    Category.distinct('parent', { parent: { $in: wanted }, active: true }),
  ]);
  if (found.length !== wanted.length) throw new HttpError(400, 'One of the extra categories no longer exists.');
  const hasChildren = new Set(parents.map(String));
  for (const item of found) {
    if (String(item.department) !== String(department)) {
      throw new HttpError(400, `"${item.name}" is in another department. Extra categories must be in the same one.`);
    }
    if (hasChildren.has(String(item._id))) {
      throw new HttpError(400, `"${item.name}" has subcategories. Please choose one of them.`);
    }
  }
  return wanted;
}

/** Product query scope for a category slug (parent includes children). */
export async function categoryProductScope(departmentId, categorySlug) {
  const category = await Category.findOne({
    department: departmentId,
    slug: categorySlug,
    active: true,
  });
  if (!category) return null;
  const children = category.parent
    ? []
    : await Category.find({ parent: category._id, active: true }).select('name rule');
  return { department: departmentId, match: categoriesMatch([category, ...children]) };
}
