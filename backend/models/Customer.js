const mongoose = require('mongoose');

const selectionImageSchema = new mongoose.Schema({
  id: String,
  url: String,
  code: String,
  description: String
}, { _id: false });

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: String,
  address: String,
  service: String,
  category: String,
  shop: { type: String, default: 'Weaves' }, // 'Weaves' | 'CFC'
  salesPersonName: String,
  status: { type: String, default: 'Enquiry' }, // 'Enquiry' | 'Measurement' | 'Estimate' | 'Production' | 'Installation'
  dateAdded: String,
  measurements: String,
  measurementDate: String,
  fabricDetails: String,
  materialCode: String,
  selectionImages: [selectionImageSchema],
  productionTimeline: String,
  deliveryDate: String,
  notes: String
}, { timestamps: true });

// Convert _id to id for frontend compatibility
customerSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: function (doc, ret) {
    ret.id = ret._id;
    delete ret._id;
  }
});

module.exports = mongoose.model('Customer', customerSchema);
