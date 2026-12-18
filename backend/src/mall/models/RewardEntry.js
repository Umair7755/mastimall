import mongoose from 'mongoose';

const { Schema, model } = mongoose;

/**
 * Game credits ledger (Play & Earn). One row per movement:
 * - earn:   + Rs for clearing a game stage. `remaining` is what is still unspent; it expires at `expiresAt`.
 * - refund: + Rs given back when an order that used credits is cancelled or returned (also spendable, also expires).
 * - spend:  − Rs used on an order. `allocations` remembers which earn/refund rows paid for it.
 * Balance = sum of `remaining` on earn/refund rows that have not expired.
 */
const allocationSchema = new Schema(
  {
    entry: { type: Schema.Types.ObjectId, ref: 'RewardEntry', required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const rewardEntrySchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: 'MallCustomer', required: true, index: true },
    kind: { type: String, enum: ['earn', 'refund', 'spend'], required: true },
    amount: { type: Number, required: true },
    remaining: { type: Number, default: 0, min: 0 },
    expiresAt: { type: Date, default: null },
    game: { type: String, default: '' },
    stage: { type: Number, default: 0 },
    /** Pakistan date (YYYY-MM-DD) the stage was cleared: each stage pays once per day. */
    day: { type: String, default: '' },
    /** Phone of the account when it earned (digits): the monthly limit is per phone number. */
    phone: { type: String, default: '' },
    order: { type: Schema.Types.ObjectId, ref: 'MallOrder', default: null },
    orderNumber: { type: String, default: '' },
    allocations: { type: [allocationSchema], default: undefined },
  },
  { timestamps: true }
);

rewardEntrySchema.index({ customer: 1, kind: 1, expiresAt: 1 });
rewardEntrySchema.index({ customer: 1, day: 1 });
rewardEntrySchema.index({ phone: 1, day: 1 }, { partialFilterExpression: { kind: 'earn' } });
// The same stage can never pay twice on one day, even if two requests race.
rewardEntrySchema.index(
  { customer: 1, game: 1, stage: 1, day: 1 },
  { unique: true, partialFilterExpression: { kind: 'earn' } }
);

export const RewardEntry = model('RewardEntry', rewardEntrySchema);
