const express = require('express');
const mongoose = require('mongoose');
const requireDb = require('../middleware/requireDb');
const LostItem = require('../models/LostItem');

const router = express.Router();

// GET /api/lost-found - List lost/found items with optional type and status filters
router.get('/', requireDb, async (req, res, next) => {
  try {
    const { type, status } = req.query;
    const filter = {};

    if (type && ['lost', 'found'].includes(type)) {
      filter.type = type;
    }
    if (status && ['open', 'resolved'].includes(status)) {
      filter.status = status;
    }

    const items = await LostItem.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

// POST /api/lost-found - Submit a lost or found item report
router.post('/', requireDb, async (req, res, next) => {
  try {
    const { type, itemName, description, location, contactDetails } = req.body;

    if (!['lost', 'found'].includes(type)) {
      return res.status(400).json({ error: 'Report type must be either "lost" or "found".' });
    }
    if (!itemName || String(itemName).trim().length < 2) {
      return res.status(400).json({ error: 'Item name is required.' });
    }
    if (!description || String(description).trim().length < 5) {
      return res.status(400).json({ error: 'Item description must be at least 5 characters.' });
    }
    if (!location || String(location).trim().length < 2) {
      return res.status(400).json({ error: 'Location is required.' });
    }
    if (!contactDetails || String(contactDetails).trim().length < 3) {
      return res.status(400).json({ error: 'Contact details are required.' });
    }

    const item = await LostItem.create({
      type,
      itemName: String(itemName).trim(),
      description: String(description).trim(),
      location: String(location).trim(),
      contactDetails: String(contactDetails).trim(),
    });

    res.status(201).json({ item, message: 'Lost & Found report submitted.' });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/lost-found/:id/status - Toggle or update item status (open / resolved)
router.patch('/:id/status', requireDb, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }
    if (!['open', 'resolved'].includes(status)) {
      return res.status(400).json({ error: 'Status must be "open" or "resolved".' });
    }

    const item = await LostItem.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    );
    if (!item) {
      return res.status(404).json({ error: 'Item report not found.' });
    }

    res.json({ item, message: `Item marked as ${status}.` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
