const mongoose = require('mongoose');

// Append-only history of every status change on a case.
// Nothing in the app ever updates or deletes a document in this collection.
const auditLogSchema = new mongoose.Schema(
  {
    caseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Case', required: true, index: true },
    fromStatus: { type: String, default: null }, // null for the very first "created" entry
    toStatus: { type: String, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    note: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AuditLog', auditLogSchema);
