import mongoose from 'mongoose';

const { Schema, model } = mongoose;

/**
 * One request to prove an email address (sign-up or forgot password). The code and the browser's ticket
 * are stored only as hashes. Rows delete themselves after two days; the last 24 hours are counted
 * against the daily email limit.
 */
const emailCodeSchema = new Schema(
  {
    purpose: { type: String, enum: ['signup', 'reset'], required: true },
    email: { type: String, required: true, index: true },
    /** Only the browser that asked holds the ticket, so a code works there and nowhere else. */
    ticketHash: { type: String, required: true, unique: true },
    codeHash: { type: String, default: '' },
    tries: { type: Number, default: 0 },
    /** When each email for this request went out. */
    sends: { type: [Date], default: [] },
    codeExpiresAt: Date,
    usedAt: Date,
    /** Account to unlock (reset, or signing in before confirming). */
    customer: { type: Schema.Types.ObjectId, ref: 'MallCustomer' },
    /** What was typed at sign-up; written to the account only after the code is right. */
    signup: { name: String, phone: String, passwordHash: String },
    name: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now, expires: 2 * 24 * 60 * 60 },
  },
  { versionKey: false }
);
emailCodeSchema.index({ sends: 1 });

export const EmailCode = model('EmailCode', emailCodeSchema);
