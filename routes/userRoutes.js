const express = require('express');
const { listUsers } = require('../controllers/userController');
const requireAuth = require('../middleware/auth');
const requireRole = require('../middleware/roleCheck');

const router = express.Router();

// Only managers need to browse agents (for the assignment dropdown)
router.get('/', requireAuth, requireRole('Manager'), listUsers);

module.exports = router;
