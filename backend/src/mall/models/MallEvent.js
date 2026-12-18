import mongoose from 'mongoose';

const { Schema, model } = mongoose;

export const EVENT_TYPES = ['page', 'product', 'search', 'checkout', 'add_cart', 'remove_cart', 'checkout_phone', 'signin', 'order'];

/** One thing a visitor did on the store. Kept for 90 days, then MongoDB removes it on its own. */
const mallEventSchema = new Schema(
  {
    visitorId: { type: String, required: true, maxlength: 64 },
    day: { type: String, required: true, maxlength: 10 },
    at: { type: Date, required: true },
    type: { type: String, enum: EVENT_TYPES, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'MallCustomer', default: null },
    path: { type: String, default: '', maxlength: 300 },
    title: { type: String, default: '', maxlength: 200 },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', default: null },
    query: { type: String, default: '', maxlength: 100 },
    qty: { type: Number, default: 0 },
    value: { type: Number, default: 0 },
    ref: { type: String, default: '', maxlength: 40 },
  },
  { versionKey: false }
);

mallEventSchema.index({ visitorId: 1, at: 1 });
mallEventSchema.index({ day: 1, type: 1 });
mallEventSchema.index({ at: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const MallEvent = model('MallEvent', mallEventSchema);
