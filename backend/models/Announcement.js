const mongoose = require('mongoose');

const ANNOUNCEMENT_CATEGORIES = [
  'Academic',
  'Events',
  'Administrative',
  'Clubs',
  'Hostel',
  'Placements',
  'General',
];

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: ANNOUNCEMENT_CATEGORIES,
        message: 'Invalid announcement category',
      },
      default: 'General',
    },
    description: {
      type: String,
      required: [true, 'Announcement description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [4000, 'Description cannot exceed 4000 characters'],
    },
    author: {
      type: String,
      trim: true,
      default: 'Campus Admin',
      maxlength: [80, 'Author name cannot exceed 80 characters'],
    },
    date: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = {
  Announcement: mongoose.model('Announcement', announcementSchema),
  ANNOUNCEMENT_CATEGORIES,
};
