import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const orderSchema = new Schema(
  {
    orderNumber: { type: String, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'MallCustomer' },
    items: [
      {
        product: { type: Schema.Types.ObjectId, ref: 'Product' },
        title: String,
        slug: String,
        image: String,
        unitPrice: Number,
        qty: Number,
      },
    ],
    customer: {
      name: String,
      phone: String,
      email: String,
      whatsapp: String,
      city: String,
      address: String,
      notes: String,
    },
    payment: {
      method: { type: String, enum: ['cod', 'jazzcash', 'easypaisa', 'bank'], default: 'cod' },
      status: {
        type: String,
        enum: ['pending', 'partial', 'paid', 'failed', 'refunded'],
        default: 'pending',
      },
      advancePlan: {
        type: String,
        enum: ['none', '25', '50', '100'],
        default: 'none',
        index: true,
      },
      discountPercent: { type: Number, default: 0 },
      discountAmount: { type: Number, default: 0 },
      /** Play & Earn game credits used on this order, and whether they were given back (cancel / return). */
      creditsUsed: { type: Number, default: 0 },
      creditsRefunded: { type: Boolean, default: false },
      /** Returning-customer reward used on this order (10% off the products, max Rs 500), in rupees. */
      loyaltyAmount: { type: Number, default: 0 },
      loyaltyReward: { type: Schema.Types.ObjectId, ref: 'MallLoyaltyReward', default: null },
      advancePercent: { type: Number, default: 0 },
      advanceAmount: { type: Number, default: 0 },
      balanceAmount: { type: Number, default: 0 },
      /** When online money (advance or full wallet/bank payment) was confirmed by the admin. */
      receivedAt: Date,
      advanceStatus: {
        type: String,
        enum: ['none', 'pending', 'verified', 'rejected'],
        default: 'none',
        index: true,
      },
      receipt: {
        url: String,
        fileName: String,
        mimeType: String,
        size: Number,
        uploadedAt: Date,
      },
    },
    shipping: {
      courier: String,
      trackingNumber: String,
      fee: { type: Number, default: 0 },
      shippedAt: Date,
      deliveredAt: Date,
    },
    /** Courier payment (Admin → Money): set when the courier paid us for this COD parcel. */
    settlement: {
      batch: { type: Schema.Types.ObjectId, ref: "CourierSettlement", default: null },
      date: String,
      expected: Number,
    },
    pricing: {
      subtotal: Number,
      discountAmount: Number,
      loyaltyAmount: Number,
      creditAmount: Number,
      shippingFee: Number,
      total: Number,
      advanceAmount: Number,
      balanceAmount: Number,
    },
    subtotal: Number,
    discountAmount: { type: Number, default: 0 },
    total: Number,
    fragile: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['new', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'],
      default: 'new',
    },
    source: { type: String, enum: ['web', 'wishlist-whatsapp', 'app'], default: 'web' },
  },
  { timestamps: true }
);

export const MallOrder = model('MallOrder', orderSchema);
