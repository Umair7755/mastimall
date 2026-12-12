import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { validate } from '../middleware/validate.js';
import { requireMallAdmin } from './middleware/mallAuth.js';
import { Product } from './models/Product.js';
import { ProductVendor, Vendor } from './models/Vendor.js';
import { isPkMobile, normalizePhone } from './lib/phone.js';
import { productVendorSchema } from './validators.js';

const router = Router();

function presentVendor(vendor) {
  return {
    id: String(vendor._id),
    name: vendor.name,
    phone: vendor.phone || '',
    address: vendor.address || '',
    cards: (vendor.cards || []).map((card) => ({ url: card.url })),
  };
}

function presentLink(link, productCount = 1) {
  return {
    id: String(link._id),
    stock: link.stock ?? null,
    price: link.price ?? null,
    updatedAt: link.updatedAt,
    vendor: { ...presentVendor(link.vendor), productCount },
  };
}

function vendorFields(body) {
  return {
    name: body.name,
    // Mobiles are stored as 03XXXXXXXXX; landlines stay as typed.
    phone: isPkMobile(body.phone) ? normalizePhone(body.phone) : body.phone,
    address: body.address,
    cards: body.cards,
  };
}

async function countProducts(vendorIds) {
  const rows = await ProductVendor.aggregate([
    { $match: { vendor: { $in: vendorIds } } },
    { $group: { _id: '$vendor', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

/** Saved vendors, used to fill the form when the same vendor sells another product. */
router.get(
  '/admin/vendors',
  requireMallAdmin,
  asyncHandler(async (_req, res) => {
    const vendors = await Vendor.find({}).sort({ updatedAt: -1 }).limit(1000).lean();
    res.json({ vendors: vendors.map(presentVendor) });
  })
);

router.get(
  '/admin/products/:id/vendors',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id).select('title images');
    if (!product) throw new HttpError(404, 'Product not found');
    const links = (
      await ProductVendor.find({ product: product._id }).sort({ createdAt: -1 }).populate('vendor')
    ).filter((link) => link.vendor);
    const counts = await countProducts(links.map((link) => link.vendor._id));
    res.json({
      product: { id: String(product._id), title: product.title, image: product.images?.[0]?.url || '' },
      vendors: links.map((link) => presentLink(link, counts.get(String(link.vendor._id)))),
    });
  })
);

router.post(
  '/admin/products/:id/vendors',
  requireMallAdmin,
  validate(productVendorSchema),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id).select('_id');
    if (!product) throw new HttpError(404, 'Product not found');

    const fields = vendorFields(req.body);
    let vendor = null;
    if (req.body.vendorId) {
      vendor = await Vendor.findById(req.body.vendorId);
      if (!vendor) throw new HttpError(404, 'That saved vendor no longer exists.');
      const linked = await ProductVendor.exists({ product: product._id, vendor: vendor._id });
      if (linked) throw new HttpError(409, `${vendor.name} is already added to this product.`);
      vendor.set(fields);
      await vendor.save();
    } else {
      vendor = await Vendor.create(fields);
    }

    const link = await ProductVendor.create({
      product: product._id,
      vendor: vendor._id,
      stock: req.body.stock,
      price: req.body.price,
    });
    link.vendor = vendor;
    const counts = await countProducts([vendor._id]);
    res.status(201).json({ vendor: presentLink(link, counts.get(String(vendor._id))) });
  })
);

router.patch(
  '/admin/product-vendors/:id',
  requireMallAdmin,
  validate(productVendorSchema),
  asyncHandler(async (req, res) => {
    const link = await ProductVendor.findById(req.params.id).populate('vendor');
    if (!link?.vendor) throw new HttpError(404, 'Vendor not found on this product.');
    link.vendor.set(vendorFields(req.body));
    await link.vendor.save();
    link.stock = req.body.stock;
    link.price = req.body.price;
    await link.save();
    const counts = await countProducts([link.vendor._id]);
    res.json({ vendor: presentLink(link, counts.get(String(link.vendor._id))) });
  })
);

/** Removes the vendor from this product only. The saved vendor stays for reuse. */
router.delete(
  '/admin/product-vendors/:id',
  requireMallAdmin,
  asyncHandler(async (req, res) => {
    const result = await ProductVendor.deleteOne({ _id: req.params.id });
    if (!result.deletedCount) throw new HttpError(404, 'Vendor not found on this product.');
    res.json({ ok: true });
  })
);

export default router;
