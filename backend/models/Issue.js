const mongoose = require('mongoose');

const ISSUE_CATEGORIES = [
  'Wi-Fi & IT',
  'Hostel & Mess',
  'Classrooms & Labs',
  'Safety & Security',
  'Cleanliness',
  'Electrical & Plumbing',
  'Other',
];

const ISSUE_STATUSES = ['Open', 'In Progress', 'Resolved'];

const issueSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      required: [true, 'Issue category is required'],
      enum: {
        values: ISSUE_CATEGORIES,
        message: 'Invalid issue category',
      },
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      minlength: [2, 'Location must be at least 2 characters'],
      maxlength: [160, 'Location cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    reporterName: {
      type: String,
      trim: true,
      default: 'Anonymous Student',
      maxlength: [100, 'Reporter name cannot exceed 100 characters'],
    },
    status: {
      type: String,
      enum: {
        values: ISSUE_STATUSES,
        message: 'Invalid issue status',
      },
      default: 'Open',
    },
  },
  { timestamps: true }
);

module.exports = {
  Issue: mongoose.model('Issue', issueSchema),
  ISSUE_CATEGORIES,
  ISSUE_STATUSES,
};
