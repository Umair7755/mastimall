import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    department: { type: Schema.Types.ObjectId, ref: 'Department', required: true, index: true },
    /** null = top-level category; set = subcategory under another category */
    parent: { type: Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
    emoji: { type: String, trim: true, maxlength: 16, default: '' },
    image: { url: String, alt: String },
    color: { type: String, default: '#EEF0FF' },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    /** Smart fill from product details; see lib/categoryRules.js. Missing = 'auto' (read from the name). */
    rule: {
      mode: { type: String, enum: ['auto', 'custom', 'off'] },
      audience: { type: [String], default: undefined },
      ageBands: { type: [String], default: undefined },
      minPrice: Number,
      maxPrice: Number,
      onSale: Boolean,
    },
    filters: [
      {
        key: { type: String },
        label: { type: String },
        type: { type: String },
        options: [{ type: String }],
      },
    ],
    seo: { title: String, description: String, intro: String },
  },
  { timestamps: true }
);

categorySchema.index({ department: 1, slug: 1 }, { unique: true });
categorySchema.index({ parent: 1, order: 1, name: 1 });

export const Category = model('Category', categorySchema);
