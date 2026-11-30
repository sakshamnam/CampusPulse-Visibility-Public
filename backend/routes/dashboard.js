const express = require('express');
const requireDb = require('../middleware/requireDb');
const { Announcement } = require('../models/Announcement');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const LostItem = require('../models/LostItem');
const { Issue } = require('../models/Issue');

const router = express.Router();

// GET /api/dashboard - Dynamic counts, recent announcements, and upcoming events from MongoDB
router.get('/', requireDb, async (req, res, next) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [
      announcementsCount,
      eventsCount,
      upcomingEventsCount,
      registrationsCount,
      lostFoundCount,
      openLostFoundCount,
      issuesCount,
      openIssuesCount,
      recentAnnouncements,
      upcomingEventsDocs,
    ] = await Promise.all([
      Announcement.countDocuments(),
      Event.countDocuments(),
      Event.countDocuments({ date: { $gte: startOfToday } }),
      Registration.countDocuments(),
      LostItem.countDocuments(),
      LostItem.countDocuments({ status: 'open' }),
      Issue.countDocuments(),
      Issue.countDocuments({ status: { $in: ['Open', 'In Progress'] } }),
      Announcement.find().sort({ date: -1, createdAt: -1 }).limit(4).lean(),
      Event.find({ date: { $gte: startOfToday } })
        .sort({ date: 1 })
        .limit(4)
        .lean(),
    ]);

    // Attach real registration counts for the upcoming events shown on dashboard
    const eventIds = upcomingEventsDocs.map((ev) => ev._id);
    const regCounts = eventIds.length
      ? await Registration.aggregate([
          { $match: { eventId: { $in: eventIds } } },
          { $group: { _id: '$eventId', count: { $sum: 1 } } },
        ])
      : [];

    const countMap = new Map(regCounts.map((r) => [String(r._id), r.count]));
    const upcomingEvents = upcomingEventsDocs.map((ev) => ({
      ...ev,
      registrationCount: countMap.get(String(ev._id)) || 0,
    }));

    res.json({
      counts: {
        announcements: announcementsCount,
        events: eventsCount,
        upcomingEvents: upcomingEventsCount,
        registrations: registrationsCount,
        lostFound: lostFoundCount,
        openLostFound: openLostFoundCount,
        issues: issuesCount,
        openIssues: openIssuesCount,
      },
      recentAnnouncements,
      upcomingEvents,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
