const mongoose = require('mongoose');

const selectionImageSchema = new mongoose.Schema({
  id: String,
  url: String,
  code: String,
  description: String
}, { _id: false });

const measurementEntrySchema = new mongoose.Schema({
  id: String,
  room: String,
  dimensions: String,
  mountType: String,
  quantity: String,
  details: String,
  recordedBy: String,
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const measurementImageSchema = new mongoose.Schema({
  id: String,
  url: String,
  caption: String,
  uploadedBy: String,
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const timelineLogSchema = new mongoose.Schema({
  id: String,
  type: { type: String, default: 'SYSTEM_EVENT' }, // 'SYSTEM_EVENT' | 'NOTE' | 'CALL' | 'STAGE_CHANGE' | 'ASSIGNMENT' | 'MEASUREMENT' | 'QUOTATION' | 'PRODUCTION' | 'INSTALLATION' | 'PAYMENT'
  title: String,
  content: { type: String, required: true },
  actorName: String,
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const projectSchema = new mongoose.Schema({
  projectName: { type: String, required: true },
  customerName: String,
  customerPhone: String,
  customerAddress: String,
  shop: { type: String, default: 'Weaves' }, // 'Weaves' | 'CFC'
  salesPersonName: String,
  assignedTo: String,
  measurementAssignee: String,
  measurementDate: String,
  measurementStatus: { type: String, default: 'PENDING' }, // 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'
  measurementNotes: String,
  siteConditions: String,
  category: String,
  status: { type: String, default: 'Enquiry' },
  startDate: String,
  endDate: String,
  budget: { type: Number, default: 0 },
  progress: { type: Number, default: 0 },
  materialCode: String,
  selectionNotes: String,
  selectionImages: [selectionImageSchema],
  measurements: [measurementEntrySchema],
  measurementImages: [measurementImageSchema],
  timelineLogs: [timelineLogSchema]
}, { timestamps: true });

projectSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => { ret.id = ret._id; delete ret._id; }
});

module.exports = mongoose.model('Project', projectSchema);
