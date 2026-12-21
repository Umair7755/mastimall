import mongoose from 'mongoose';

const { Schema, model } = mongoose;

/**
 * "10% off your next order": one reward per delivered order, found at checkout by phone number.
 *
 * available → reserved (an order is using it) → used (that order was delivered)
 * A cancelled or returned order gives its reserved reward back (available again).
 * A reward earned by an order that is later cancelled or returned, and not used yet, becomes void.
 * Expiry is read from expiresAt; nothing has to run to expire a reward.
 */
const loyaltyRewardSchema = new Schema(
  {
    phone: { type: String, required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'MallCustomer', default: null },
    customerName: { type: String, default: '' },
    percent: { type: Number, required: true },
    maxAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['available', 'reserved', 'used', 'void'],
      default: 'available',
      index: true,
    },
    expiresAt: { type: Date, required: true },
    /** The delivered order that earned it: one reward per order. */
    earnedFrom: {
      order: { type: Schema.Types.ObjectId, ref: 'MallOrder', required: true, unique: true },
      orderNumber: String,
      total: Number,
    },
    /** The order that used it, and the rupees it took off. */
    usedOn: {
      order: { type: Schema.Types.ObjectId, ref: 'MallOrder', default: null, index: true },
      orderNumber: String,
      amount: Number,
      total: Number,
      at: Date,
    },
  },
  { timestamps: true }
);

loyaltyRewardSchema.index({ phone: 1, status: 1, expiresAt: 1 });

export const MallLoyaltyReward = model('MallLoyaltyReward', loyaltyRewardSchema);
