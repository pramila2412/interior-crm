const mongoose = require('mongoose');

const assigneeSchema = new mongoose.Schema({
  userId: String,
  name: String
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
  completedAt: String
}, { timestamps: true });

installationSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => { ret.id = ret._id; delete ret._id; }
});

module.exports = mongoose.model('Installation', installationSchema);
