const express = require('express');
const mongoose = require('mongoose');
const requireDb = require('../middleware/requireDb');
const { Announcement, ANNOUNCEMENT_CATEGORIES } = require('../models/Announcement');

const router = express.Router();

// GET /api/announcements - List announcements with optional category and search query
router.get('/', requireDb, async (req, res, next) => {
  try {
    const { category, search } = req.query;
    const filter = {};

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { author: regex }];
    }

    const announcements = await Announcement.find(filter)
      .sort({ date: -1, createdAt: -1 })
      .lean();

    res.json({ announcements, categories: ANNOUNCEMENT_CATEGORIES });
  } catch (err) {
    next(err);
  }
});

// POST /api/announcements - Create a new announcement
router.post('/', requireDb, async (req, res, next) => {
  try {
    const { title, category, description, author, date } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Announcement title is required.' });
    }
    if (!description || String(description).trim().length < 10) {
      return res
        .status(400)
        .json({ error: 'Announcement description must be at least 10 characters.' });
    }

    const announcement = await Announcement.create({
      title: String(title).trim(),
      category: category || 'General',
      description: String(description).trim(),
      author: author && String(author).trim() ? String(author).trim() : 'Campus Admin',
      date: date ? new Date(date) : new Date(),
    });

    res.status(201).json({ announcement, message: 'Announcement published successfully.' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/announcements/:id - Remove an announcement
router.delete('/:id', requireDb, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid announcement ID.' });
    }

    const deleted = await Announcement.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Announcement not found.' });
    }

    res.json({ message: 'Announcement deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
