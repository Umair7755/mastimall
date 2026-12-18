import mongoose from 'mongoose';

const { Schema, model } = mongoose;

export const MONEY_ACCOUNTS = ['cash', 'bank', 'jazzcash', 'easypaisa'];
export const MONEY_KINDS = ['capital', 'expense', 'income', 'withdrawal', 'transfer'];

/**
 * Cash book row the owner types in (Admin → Money):
 * - capital:    money the owner puts into the business (+ to `account`)
 * - income:     other money in, e.g. a cash sale at the shop (+ to `account`)
 * - expense:    fuel, packing, rent… (− from `account`)
 * - withdrawal: money the owner takes out for himself (− from `account`)
 * - transfer:   move money between own accounts, e.g. bank → cash (− `account`, + `toAccount`)
 * Courier payments and online advances are counted from their own records, not copied here.
 */
const moneyEntrySchema = new Schema(
  {
    /** Pakistan date YYYY-MM-DD (what the owner picked). */
    date: { type: String, required: true, index: true },
    kind: { type: String, enum: MONEY_KINDS, required: true, index: true },
    category: { type: String, trim: true, default: '' },
    amount: { type: Number, required: true, min: 1 },
    account: { type: String, enum: MONEY_ACCOUNTS, required: true },
    toAccount: { type: String, enum: [...MONEY_ACCOUNTS, ''], default: '' },
    note: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const MoneyEntry = model('MoneyEntry', moneyEntrySchema);
