import mongoose from 'mongoose';

const { Schema, model } = mongoose;

/** A shop or person we buy from. Admin only: never include this in storefront responses. */
const vendorSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, trim: true, maxlength: 20, default: '', index: true },
    address: { type: String, trim: true, maxlength: 300, default: '' },
    /** Photos of the visiting card (front, back, shop sign…). */
    cards: [{ _id: false, url: { type: String, required: true } }],
  },
  { timestamps: true }
);

/** One vendor selling one product, with the stock and price that vendor gives. */
const productVendorSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    vendor: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
    /** null = not asked yet, 0 = vendor is out of stock. */
    stock: { type: Number, min: 0, default: null },
    /** What the vendor charges us per piece, in Rs. null = not asked yet. */
    price: { type: Number, min: 0, default: null },
  },
  { timestamps: true }
);

productVendorSchema.index({ product: 1, vendor: 1 }, { unique: true });

export const Vendor = model('Vendor', vendorSchema);
export const ProductVendor = model('ProductVendor', productVendorSchema);
