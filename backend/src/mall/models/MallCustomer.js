import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const customerSchema = new Schema(
  {
    name: { type: String, trim: true, default: '' },
    phone: { type: String, index: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    /**
     * 'pending' = signed up but has not entered the emailed code yet: cannot be used, and does not hold its
     * email or phone against anybody else. 'verified' = the code was right, or Google confirmed the email.
     * Empty = made before codes existed, at checkout, or when the code could not be emailed.
     */
    emailStatus: { type: String, enum: ['', 'pending', 'verified'], default: '' },
    passwordHash: String,
    /** Set when the password changes: sessions made before it stop working (admin). */
    passwordChangedAt: Date,
    addresses: [{ label: String, city: String, address: String }],
    wishlist: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    /** 'order' = made automatically at a guest checkout; has no password until the shopper sets one. */
    source: { type: String, enum: ['signup', 'order', 'admin', 'google'], default: 'signup' },
    /** Google account id, set the first time they use "Continue with Google". */
    googleId: { type: String, index: { unique: true, sparse: true } },
    avatar: { type: String, default: '' },
    /** Storefront lockout — kept in sync with MallBlocklist user rows */
    blocked: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

customerSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

// The admin account is protected: no delete of any kind ever matches it, and its role never changes.
for (const op of ['deleteOne', 'deleteMany', 'findOneAndDelete', 'findOneAndRemove']) {
  customerSchema.pre(op, { query: true, document: false }, function protectAdmin() {
    this.where({ role: { $ne: 'admin' } });
  });
}
customerSchema.pre('deleteOne', { document: true, query: false }, function protectAdminDoc() {
  if (this.role === 'admin') throw new Error('The admin account cannot be deleted.');
});
customerSchema.post('init', function rememberRole() {
  this.$locals.savedRole = this.role;
});
customerSchema.pre('save', function lockRole() {
  if (!this.isNew && this.isModified('role') && this.$locals.savedRole === 'admin') {
    throw new Error('The admin role cannot be changed.');
  }
});

export const MallCustomer = model('MallCustomer', customerSchema);
