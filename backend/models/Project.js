const mongoose = require('mongoose');

const selectionImageSchema = new mongoose.Schema({
  id: String,
  url: String,
  code: String,
  description: String
}, { _id: false });

const projectSchema = new mongoose.Schema({
  projectName: { type: String, required: true },
  customerName: String,
  customerPhone: String,
  customerAddress: String,
  shop: { type: String, default: 'Weaves' }, // 'Weaves' | 'CFC'
  salesPersonName: String,
  category: String,
  status: { type: String, default: 'Enquiry' },
  startDate: String,
  endDate: String,
  budget: { type: Number, default: 0 },
  progress: { type: Number, default: 0 },
  materialCode: String,
  selectionNotes: String,
  selectionImages: [selectionImageSchema]
}, { timestamps: true });

projectSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => { ret.id = ret._id; delete ret._id; }
});

module.exports = mongoose.model('Project', projectSchema);
