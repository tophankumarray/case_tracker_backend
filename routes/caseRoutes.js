const express = require('express');
const { body, validationResult } = require('express-validator');
const requireAuth = require('../middleware/auth');
const requireRole = require('../middleware/roleCheck');
const { upload } = require('../middleware/upload');
const { CASE_TYPES } = require('../models/Case');

const {
  createCase,
  listCases,
  getCase,
  assignCase,
  changeStatus,
  setVerdict,
} = require('../controllers/caseController');
const { uploadDocument } = require('../controllers/documentController');
const { addComment } = require('../controllers/commentController');

const router = express.Router();

// helper to run express-validator checks and short-circuit with 400 on failure
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ message: 'Validation failed', errors: errors.array() });
  }
  next();
}

router.use(requireAuth); // every case route requires a logged-in user

router.post(
  '/',
  requireRole('Manager'),
  [
    body('clientName').trim().notEmpty().withMessage('clientName is required'),
    body('subjectName').trim().notEmpty().withMessage('subjectName is required'),
    body('caseType').isIn(CASE_TYPES).withMessage(`caseType must be one of: ${CASE_TYPES.join(', ')}`),
    body('dueDate').isISO8601().withMessage('dueDate must be a valid date'),
    body('assignedTo').optional().isMongoId().withMessage('assignedTo must be a valid user id'),
  ],
  validate,
  createCase
);

router.get('/', listCases);

router.get('/:id', getCase);

router.patch(
  '/:id/assign',
  requireRole('Manager'),
  [body('assignedTo').isMongoId().withMessage('assignedTo must be a valid user id')],
  validate,
  assignCase
);

router.patch(
  '/:id/status',
  requireRole('Agent'),
  [body('status').notEmpty().withMessage('status is required')],
  validate,
  changeStatus
);

router.patch(
  '/:id/verdict',
  requireRole('Manager'),
  [
    body('status').isIn(['Cleared', 'Discrepant']).withMessage('status must be Cleared or Discrepant'),
    body('verdictNote').optional().isString().isLength({ max: 2000 }),
  ],
  validate,
  setVerdict
);

router.post(
  '/:id/documents',
  requireRole('Agent'),
  upload.single('file'),
  uploadDocument
);

router.post(
  '/:id/comments',
  [body('text').trim().notEmpty().withMessage('text is required')],
  validate,
  addComment
);

module.exports = router;
