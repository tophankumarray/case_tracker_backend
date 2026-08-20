const Case = require('../models/Case');
const AuditLog = require('../models/AuditLog');
const Document = require('../models/Document');
const Comment = require('../models/Comment');
const { canTransition } = require('../utils/transitions');

// POST /api/cases  (Manager only)
// Creates a case. If assignedTo is given, it goes straight New -> Assigned
// and that transition is written to the audit log too.
async function createCase(req, res, next) {
  try {
    const { clientName, subjectName, caseType, dueDate, assignedTo } = req.body;

    const newCase = await Case.create({
      clientName,
      subjectName,
      caseType,
      dueDate,
      createdBy: req.user.id,
      status: 'New',
    });

    await AuditLog.create({
      caseId: newCase._id,
      fromStatus: null,
      toStatus: 'New',
      changedBy: req.user.id,
      note: 'Case created',
    });

    if (assignedTo) {
      const check = canTransition('New', 'Assigned', req.user.role);
      if (!check.ok) return res.status(400).json({ message: check.reason });

      newCase.assignedTo = assignedTo;
      newCase.status = 'Assigned';
      await newCase.save();

      await AuditLog.create({
        caseId: newCase._id,
        fromStatus: 'New',
        toStatus: 'Assigned',
        changedBy: req.user.id,
        note: 'Assigned at creation',
      });
    }

    res.status(201).json({ case: newCase });
  } catch (err) {
    next(err);
  }
}

// GET /api/cases?search=&status=&agent=&page=&limit=
// Agents are always restricted to their own cases, regardless of query params.
async function listCases(req, res, next) {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);
    const skip = (page - 1) * limit;

    const filter = {};

    if (req.user.role === 'Agent') {
      filter.assignedTo = req.user.id; // agents can never see others' cases
    } else if (req.query.agent) {
      filter.assignedTo = req.query.agent;
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.search) {
      const s = req.query.search.trim();
      filter.$or = [
        { clientName: { $regex: s, $options: 'i' } },
        { subjectName: { $regex: s, $options: 'i' } },
      ];
    }

    const [cases, total] = await Promise.all([
      Case.find(filter)
        .populate('assignedTo', 'name email')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Case.countDocuments(filter),
    ]);

    res.json({
      cases,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

// GET /api/cases/:id
async function getCase(req, res, next) {
  try {
    const found = await Case.findById(req.params.id)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');

    if (!found) return res.status(404).json({ message: 'Case not found' });

    // an agent may only view their own case
    if (req.user.role === 'Agent' && (!found.assignedTo || found.assignedTo._id.toString() !== req.user.id)) {
      return res.status(403).json({ message: 'You do not have access to this case' });
    }

    const [documents, comments, auditLog] = await Promise.all([
      Document.find({ caseId: found._id }).populate('uploadedBy', 'name role').sort({ createdAt: -1 }),
      Comment.find({ caseId: found._id }).populate('authorId', 'name role').sort({ createdAt: 1 }),
      AuditLog.find({ caseId: found._id }).populate('changedBy', 'name role').sort({ createdAt: 1 }),
    ]);

    res.json({ case: found, documents, comments, auditLog });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/cases/:id/assign  (Manager only) - assign/reassign an agent
async function assignCase(req, res, next) {
  try {
    const { assignedTo } = req.body;
    if (!assignedTo) return res.status(400).json({ message: 'assignedTo is required' });

    const found = await Case.findById(req.params.id);
    if (!found) return res.status(404).json({ message: 'Case not found' });

    // Assigning is only a formal "transition" the first time (New -> Assigned).
    // Reassigning within Assigned/In Progress just changes the owner, not the status.
    if (found.status === 'New') {
      const check = canTransition('New', 'Assigned', req.user.role);
      if (!check.ok) return res.status(400).json({ message: check.reason });
      found.status = 'Assigned';
      await AuditLog.create({
        caseId: found._id,
        fromStatus: 'New',
        toStatus: 'Assigned',
        changedBy: req.user.id,
      });
    } else if (!['Assigned', 'In Progress'].includes(found.status)) {
      return res.status(400).json({ message: `Cannot reassign a case that is ${found.status}` });
    }

    found.assignedTo = assignedTo;
    await found.save();

    res.json({ case: found });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/cases/:id/status  (role depends on transition, checked by canTransition)
// Used for Agent moves: Assigned -> In Progress, In Progress -> Submitted
async function changeStatus(req, res, next) {
  try {
    const { status: toStatus } = req.body;
    if (!toStatus) return res.status(400).json({ message: 'status is required' });

    const found = await Case.findById(req.params.id);
    if (!found) return res.status(404).json({ message: 'Case not found' });

    if (req.user.role === 'Agent' && (!found.assignedTo || found.assignedTo.toString() !== req.user.id)) {
      return res.status(403).json({ message: 'You do not have access to this case' });
    }

    const check = canTransition(found.status, toStatus, req.user.role);
    if (!check.ok) return res.status(400).json({ message: check.reason });

    const fromStatus = found.status;
    found.status = toStatus;
    await found.save();

    await AuditLog.create({
      caseId: found._id,
      fromStatus,
      toStatus,
      changedBy: req.user.id,
    });

    res.json({ case: found });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/cases/:id/verdict  (Manager only) - Submitted -> Cleared/Discrepant
async function setVerdict(req, res, next) {
  try {
    const { status: toStatus, verdictNote } = req.body;
    if (!['Cleared', 'Discrepant'].includes(toStatus)) {
      return res.status(400).json({ message: 'status must be Cleared or Discrepant' });
    }

    const found = await Case.findById(req.params.id);
    if (!found) return res.status(404).json({ message: 'Case not found' });

    const check = canTransition(found.status, toStatus, req.user.role);
    if (!check.ok) return res.status(400).json({ message: check.reason });

    const fromStatus = found.status;
    found.status = toStatus;
    found.verdictNote = verdictNote || '';
    await found.save();

    await AuditLog.create({
      caseId: found._id,
      fromStatus,
      toStatus,
      changedBy: req.user.id,
      note: verdictNote || '',
    });

    res.json({ case: found });
  } catch (err) {
    next(err);
  }
}

module.exports = { createCase, listCases, getCase, assignCase, changeStatus, setVerdict };
