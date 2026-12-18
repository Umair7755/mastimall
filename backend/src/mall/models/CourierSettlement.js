import mongoose from 'mongoose';
import { MONEY_ACCOUNTS } from './MoneyEntry.js';

const { Schema, model } = mongoose;

/**
 * One payment from a courier (TCS, PostEx…) for many delivered COD parcels.
 * expected = what customers paid the rider for those parcels; received = what reached our account.
 * The difference is what the courier kept (charges, return fees…).
 */
const settlementSchema = new Schema(
  {
    courier: { type: String, required: true, trim: true, index: true },
    /** Pakistan date YYYY-MM-DD the money arrived. */
    date: { type: String, required: true, index: true },
    received: { type: Number, required: true, min: 0 },
    expected: { type: Number, required: true, min: 0 },
    account: { type: String, enum: MONEY_ACCOUNTS, default: 'bank' },
    reference: { type: String, trim: true, default: '' },
    note: { type: String, trim: true, default: '' },
    orders: [
      {
        _id: false,
        order: { type: Schema.Types.ObjectId, ref: 'MallOrder', required: true },
        orderNumber: String,
        expected: Number,
      },
    ],
  },
  { timestamps: true }
);

export const CourierSettlement = model('CourierSettlement', settlementSchema);
