const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, required: true }, // 'Superadmin' | 'Admin' | 'HR' | 'Sales' | 'Measurement' | 'Installation'
  shop: { type: String, required: true }, // 'Weaves' | 'CFC' | 'Both'
  phone: String
}, { timestamps: true });

userSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => { ret.id = ret._id; delete ret._id; }
});

module.exports = mongoose.model('User', userSchema);
