const express = require('express');
const mongoose = require('mongoose');
const requireDb = require('../middleware/requireDb');
const { Issue, ISSUE_CATEGORIES, ISSUE_STATUSES } = require('../models/Issue');

const router = express.Router();

// GET /api/issues - List campus complaints with optional status/category filter
router.get('/', requireDb, async (req, res, next) => {
  try {
    const { status, category } = req.query;
    const filter = {};

    if (status && status !== 'All') {
      filter.status = status;
    }
    if (category && category !== 'All') {
      filter.category = category;
    }

    const issues = await Issue.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ issues, categories: ISSUE_CATEGORIES, statuses: ISSUE_STATUSES });
  } catch (err) {
    next(err);
  }
});

// POST /api/issues - Submit a new campus issue report
router.post('/', requireDb, async (req, res, next) => {
  try {
    const { category, location, description, reporterName } = req.body;

    if (!category || !ISSUE_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Please select a valid issue category.' });
    }
    if (!location || String(location).trim().length < 2) {
      return res.status(400).json({ error: 'Location is required.' });
    }
    if (!description || String(description).trim().length < 10) {
      return res.status(400).json({ error: 'Issue description must be at least 10 characters.' });
    }

    const issue = await Issue.create({
      category,
      location: String(location).trim(),
      description: String(description).trim(),
      reporterName:
        reporterName && String(reporterName).trim()
          ? String(reporterName).trim()
          : 'Anonymous Student',
    });

    res.status(201).json({ issue, message: 'Campus issue reported successfully.' });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/issues/:id/status - Update complaint status
router.patch('/:id/status', requireDb, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid issue ID.' });
    }
    if (!ISSUE_STATUSES.includes(status)) {
      return res
        .status(400)
        .json({ error: `Status must be one of: ${ISSUE_STATUSES.join(', ')}.` });
    }

    const issue = await Issue.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    );
    if (!issue) {
      return res.status(404).json({ error: 'Issue not found.' });
    }

    res.json({ issue, message: `Issue status updated to ${status}.` });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
