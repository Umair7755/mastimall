import mongoose from 'mongoose';

const { Schema, model } = mongoose;

/** One document per visitor per calendar day (Asia/Karachi), with where they came from and how. */
const mallVisitSchema = new Schema(
  {
    visitorId: { type: String, required: true, index: true, maxlength: 64 },
    day: { type: String, required: true, index: true, maxlength: 10 },
    userId: { type: Schema.Types.ObjectId, ref: 'MallCustomer', default: null },
    guestId: { type: String, default: '', maxlength: 64 },
    path: { type: String, default: '/', maxlength: 200 },
    landing: { type: String, default: '', maxlength: 300 },
    source: { type: String, default: '', maxlength: 40 },
    campaign: { type: String, default: '', maxlength: 100 },
    referrer: { type: String, default: '', maxlength: 200 },
    device: { type: String, default: '', maxlength: 20 },
    os: { type: String, default: '', maxlength: 20 },
    browser: { type: String, default: '', maxlength: 30 },
    city: { type: String, default: '', maxlength: 60 },
    region: { type: String, default: '', maxlength: 60 },
    country: { type: String, default: '', maxlength: 4 },
    pages: { type: Number, default: 0 },
    lastSeenAt: { type: Date, default: null },
  },
  { timestamps: true }
);

mallVisitSchema.index({ visitorId: 1, day: 1 }, { unique: true });
mallVisitSchema.index({ lastSeenAt: -1 });
mallVisitSchema.index({ userId: 1 });

export const MallVisit = model('MallVisit', mallVisitSchema);
