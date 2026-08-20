const express = require('express');
const requireAuth = require('../middleware/auth');
const { downloadDocument } = require('../controllers/documentController');

const router = express.Router();

router.get('/:docId/download', requireAuth, downloadDocument);

module.exports = router;
