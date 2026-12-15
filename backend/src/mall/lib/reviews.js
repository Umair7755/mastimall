import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';

export function presentReview(doc) {
  const item = doc.toObject ? doc.toObject() : doc;
  return {
    id: String(item._id),
    productId: item.product ? String(item.product) : null,
    name: item.name,
    rating: item.rating,
    title: item.title || '',
    text: item.text,
    city: item.city || '',
    source: item.source || 'customer',
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

/** Recalculate product.ratingAvg / ratingCount from live Review docs. */
export async function refreshProductRating(productId) {
  const stats = await Review.aggregate([
    { $match: { product: productId } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const avg = stats[0]?.avg || 0;
  const count = stats[0]?.count || 0;
  const ratingAvg = Math.round(avg * 10) / 10;
  const ratingCount = count;
  await Product.updateOne({ _id: productId }, { $set: { ratingAvg, ratingCount } });
  return { ratingAvg, ratingCount };
}

/** Store-wide reviews for the /reviews page: overall numbers plus one page of the newest reviews. */
export async function storeReviewsPage({ page = 1, limit = 12 } = {}) {
  const live = await Product.find({ status: 'active' }).distinct('_id');
  const match = { product: { $in: live } };
  const [stats, total, docs] = await Promise.all([
    Review.aggregate([{ $match: match }, { $group: { _id: '$rating', count: { $sum: 1 } } }]),
    Review.countDocuments(match),
    Review.find(match)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate({
        path: 'product',
        select: 'title slug images department category categoryParent',
        populate: [
          { path: 'department', select: 'slug' },
          { path: 'categoryParent', select: 'slug' },
          { path: 'category', select: 'slug' },
        ],
      }),
  ]);
  const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: stats.find((row) => Math.round(row._id) === stars)?.count || 0,
  }));
  const sum = stats.reduce((acc, row) => acc + row._id * row.count, 0);
  return {
    summary: { average: total ? Math.round((sum / total) * 10) / 10 : 0, count: total, breakdown },
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    items: docs.map((doc) => {
      const product = doc.product;
      const pathCategory = product?.categoryParent || product?.category;
      return {
        ...presentReview(doc),
        productId: product ? String(product._id) : null,
        product: product
          ? {
              title: product.title,
              slug: product.slug,
              image: product.images?.[0]?.url || '',
              department: { slug: product.department?.slug || '' },
              pathCategory: { slug: pathCategory?.slug || '' },
            }
          : null,
      };
    }),
  };
}
