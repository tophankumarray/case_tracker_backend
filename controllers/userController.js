const User = require('../models/User');

// GET /api/users?role=Agent
async function listUsers(req, res, next) {
  try {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    const users = await User.find(filter).select('name email role').sort({ name: 1 });
    res.json({ users });
  } catch (err) {
    next(err);
  }
}

module.exports = { listUsers };
