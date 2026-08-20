// Catches errors thrown/passed via next(err) anywhere in the app
// and turns them into a consistent JSON response.
function errorHandler(err, _req, res, _next) {
  console.error(err);

  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: err.message });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: `Invalid id: ${err.value}` });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate value', field: Object.keys(err.keyPattern || {}) });
  }
  if (err.message === 'Unsupported file type') {
    return res.status(400).json({ message: err.message });
  }

  res.status(err.status || 500).json({ message: err.message || 'Server error' });
}

module.exports = errorHandler;
