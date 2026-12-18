import mongoose from 'mongoose';

const { Schema, model } = mongoose;

/**
 * Play & Earn monthly counter: how much one phone number (or one account without a phone) has earned in one
 * Pakistan calendar month. The monthly limit is checked and raised in one atomic update on this row, so two
 * wins at the same moment can never go past the limit.
 * key = "<phone or c:customerId>:<YYYY-MM>"
 */
const rewardMonthSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    earned: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const RewardMonth = model('RewardMonth', rewardMonthSchema);
