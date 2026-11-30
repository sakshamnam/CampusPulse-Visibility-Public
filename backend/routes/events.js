const express = require('express');
const mongoose = require('mongoose');
const requireDb = require('../middleware/requireDb');
const Event = require('../models/Event');
const Registration = require('../models/Registration');

const router = express.Router();

// GET /api/events - List all events with live registration counts
router.get('/', requireDb, async (req, res, next) => {
  try {
    const events = await Event.find().sort({ date: 1, createdAt: -1 }).lean();

    const eventIds = events.map((ev) => ev._id);
    const counts = eventIds.length
      ? await Registration.aggregate([
          { $match: { eventId: { $in: eventIds } } },
          { $group: { _id: '$eventId', count: { $sum: 1 } } },
        ])
      : [];

    const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
    const enriched = events.map((ev) => ({
      ...ev,
      registrationCount: countMap.get(String(ev._id)) || 0,
    }));

    res.json({ events: enriched });
  } catch (err) {
    next(err);
  }
});

// POST /api/events - Create a new campus event
router.post('/', requireDb, async (req, res, next) => {
  try {
    const { title, venue, date, description, organizer, capacity } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ error: 'Event title is required.' });
    }
    if (!venue || !String(venue).trim()) {
      return res.status(400).json({ error: 'Event venue is required.' });
    }
    if (!date || Number.isNaN(new Date(date).getTime())) {
      return res.status(400).json({ error: 'A valid event date and time is required.' });
    }
    if (!description || String(description).trim().length < 10) {
      return res.status(400).json({ error: 'Event description must be at least 10 characters.' });
    }

    const parsedCapacity =
      capacity !== undefined && capacity !== null && capacity !== ''
        ? Number(capacity)
        : null;

    if (parsedCapacity !== null && (!Number.isInteger(parsedCapacity) || parsedCapacity < 1)) {
      return res.status(400).json({ error: 'Capacity must be a positive whole number.' });
    }

    const event = await Event.create({
      title: String(title).trim(),
      venue: String(venue).trim(),
      date: new Date(date),
      description: String(description).trim(),
      organizer:
        organizer && String(organizer).trim()
          ? String(organizer).trim()
          : 'Campus Events Committee',
      capacity: parsedCapacity,
    });

    res.status(201).json({
      event: { ...event.toObject(), registrationCount: 0 },
      message: 'Event created successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/events/:id/register - Register a student for an event (prevents duplicates)
router.post('/:id/register', requireDb, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid event ID.' });
    }

    const { studentName, studentEmail, studentId } = req.body;
    if (!studentName || String(studentName).trim().length < 2) {
      return res.status(400).json({ error: 'Student name is required (min 2 characters).' });
    }

    const normalizedEmail = studentEmail ? String(studentEmail).trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({ error: 'A valid student email address is required.' });
    }

    const event = await Event.findById(id);
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    // Check duplicate registration explicitly before capacity check
    const existing = await Registration.findOne({
      eventId: event._id,
      studentEmail: normalizedEmail,
    });
    if (existing) {
      return res.status(409).json({
        error: `${normalizedEmail} is already registered for "${event.title}".`,
      });
    }

    if (event.capacity !== null) {
      const currentCount = await Registration.countDocuments({ eventId: event._id });
      if (currentCount >= event.capacity) {
        return res.status(400).json({ error: 'This event has reached maximum capacity.' });
      }
    }

    const registration = await Registration.create({
      eventId: event._id,
      studentName: String(studentName).trim(),
      studentEmail: normalizedEmail,
      studentId: studentId ? String(studentId).trim() : '',
    });

    const registrationCount = await Registration.countDocuments({ eventId: event._id });

    res.status(201).json({
      registration,
      registrationCount,
      message: `Successfully registered for ${event.title}!`,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        error: 'You are already registered for this event.',
      });
    }
    next(err);
  }
});

// GET /api/events/:id/registrations - View registrations for an event
router.get('/:id/registrations', requireDb, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid event ID.' });
    }

    const event = await Event.findById(id).lean();
    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const registrations = await Registration.find({ eventId: id })
      .sort({ createdAt: -1 })
      .select('studentName studentEmail studentId createdAt')
      .lean();

    res.json({ eventTitle: event.title, count: registrations.length, registrations });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
