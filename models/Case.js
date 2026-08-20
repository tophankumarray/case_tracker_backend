const mongoose = require('mongoose');

const CASE_STATUSES = [
  'New',
  'Assigned',
  'In Progress',
  'Submitted',
  'Cleared',
  'Discrepant',
];

const CASE_TYPES = ['Background Check', 'Document Verification', 'Address Verification', 'Other'];

const caseSchema = new mongoose.Schema(
  {
    clientName: { type: String, required: true, trim: true },
    subjectName: { type: String, required: true, trim: true },
    caseType: { type: String, enum: CASE_TYPES, required: true },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: CASE_STATUSES,
      default: 'New',
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    verdictNote: { type: String, default: '' }, // manager's reason for Cleared/Discrepant
  },
  { timestamps: true }
);

// Index used by list/search/filter/pagination queries
caseSchema.index({ clientName: 'text', subjectName: 'text' });
caseSchema.index({ status: 1, assignedTo: 1 });

module.exports = mongoose.model('Case', caseSchema);
module.exports.CASE_STATUSES = CASE_STATUSES;
module.exports.CASE_TYPES = CASE_TYPES;
