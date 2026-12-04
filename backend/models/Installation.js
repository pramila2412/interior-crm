const mongoose = require('mongoose');

const assigneeSchema = new mongoose.Schema({
  userId: String,
  name: String
}, { _id: false });

const installationPhotoSchema = new mongoose.Schema({
  id: String,
  url: String,
  caption: String,
  uploadedBy: String,
  stepId: String,
  kind: { type: String, default: 'SITE' }, // 'COMPLETED' | 'PENDING' | 'SITE'
  createdAt: { type: Date, default: Date.now }
}, { _id: false });

const checklistStepSchema = new mongoose.Schema({
  id: String,
  order: { type: Number, default: 1 },
  title: { type: String, required: true },
  instructions: String,
  status: { type: String, default: 'PENDING' }, // 'PENDING' | 'COMPLETED'
  installerNotes: String,
  photos: [installationPhotoSchema],
  updatedBy: String,
  updatedAt: String
}, { _id: false });

const installationSchema = new mongoose.Schema({
  projectId: String,
  projectName: String,
  shop: { type: String, default: 'Weaves' }, // 'Weaves' | 'CFC'
  customerName: String,
  customerPhone: String,
  scheduledDate: String,
  timeSlot: String,
  address: String,
  teamLead: String,
  assigneeName: String,
  assignees: [assigneeSchema], // 1 or 2 installation persons
  status: { type: String, default: 'SCHEDULED' }, // 'SCHEDULED' | 'IN_PROGRESS' | 'PENDING' | 'COMPLETED' | 'RESCHEDULED'
  notes: String,
  pendingNotes: String,
  checklist: [checklistStepSchema], // Admin-ordered tasks (what to complete 1st, 2nd, etc.)
  siteImages: [installationPhotoSchema], // Overall completion / pending work photos uploaded by installer
  completedAt: String
}, { timestamps: true });

installationSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => { ret.id = ret._id; delete ret._id; }
});

module.exports = mongoose.model('Installation', installationSchema);
