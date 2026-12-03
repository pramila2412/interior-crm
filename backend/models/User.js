const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  password: { type: String, required: true, default: 'admin123' },
  role: { type: String, default: 'Sales' }, // 'Superadmin' | 'Admin' | 'HR' | 'Sales' | 'Installation'
  shop: { type: String, default: 'Both' }, // 'Weaves' | 'CFC' | 'Both'
  phone: String
}, { timestamps: true });

userSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => { ret.id = ret._id; delete ret._id; }
});

module.exports = mongoose.model('User', userSchema);
