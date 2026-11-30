const mongoose = require('mongoose');

/**
 * Guard middleware that rejects DB-backed requests promptly when MongoDB is unavailable,
 * preventing Mongoose command buffering timeouts.
 */
function requireDb(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      error:
        'Database is not connected. Configure MONGO_URI in backend/.env and ensure MongoDB Atlas is reachable.',
      dbConnected: false,
    });
  }
  next();
}

module.exports = requireDb;
