const fs = require('fs');
const path = require('path');
const Case = require('../models/Case');
const Document = require('../models/Document');

async function assertCaseAccess(caseDoc, user, res) {
  if (!caseDoc) {
    res.status(404).json({ message: 'Case not found' });
    return false;
  }
  if (user.role === 'Agent' && (!caseDoc.assignedTo || caseDoc.assignedTo.toString() !== user.id)) {
    res.status(403).json({ message: 'You do not have access to this case' });
    return false;
  }
  return true;
}

// POST /api/cases/:id/documents
async function uploadDocument(req, res, next) {
  try {
    const caseDoc = await Case.findById(req.params.id);
    const ok = await assertCaseAccess(caseDoc, req.user, res);
    if (!ok) return;

    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    // Agents can only attach files while actively working the case
    if (req.user.role === 'Agent' && !['Assigned', 'In Progress'].includes(caseDoc.status)) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: `Cannot upload documents while case is ${caseDoc.status}` });
    }

    const doc = await Document.create({
      caseId: caseDoc._id,
      originalName: req.file.originalname,
      storedFileName: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      uploadedBy: req.user.id,
    });

    res.status(201).json({ document: doc });
  } catch (err) {
    next(err);
  }
}

// GET /api/documents/:docId/download
async function downloadDocument(req, res, next) {
  try {
    const doc = await Document.findById(req.params.docId);
    if (!doc) return res.status(404).json({ message: 'Document not found' });

    const caseDoc = await Case.findById(doc.caseId);
    const ok = await assertCaseAccess(caseDoc, req.user, res);
    if (!ok) return;

    const filePath = path.join(__dirname, '..', 'uploads', doc.storedFileName);
    if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'File missing on server' });

    res.download(filePath, doc.originalName);
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadDocument, downloadDocument };
