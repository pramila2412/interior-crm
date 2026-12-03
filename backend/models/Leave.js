const mongoose = require('mongoose');

const leaveSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  userName: { type: String, required: true },
  userRole: { type: String, default: 'Installation' },
  shop: { type: String, default: 'Both' },
  startDate: { type: String, required: true }, // YYYY-MM-DD
  endDate: { type: String, required: true },   // YYYY-MM-DD
  reason: String,
  status: { type: String, default: 'PENDING' }, // 'PENDING' | 'APPROVED' | 'REJECTED'
  reviewedBy: String
}, { timestamps: true });

leaveSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => { ret.id = ret._id; delete ret._id; }
});

module.exports = mongoose.model('Leave', leaveSchema);
