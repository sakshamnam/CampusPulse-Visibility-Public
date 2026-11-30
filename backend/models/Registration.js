const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event reference is required'],
      index: true,
    },
    studentName: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
      minlength: [2, 'Student name must be at least 2 characters'],
      maxlength: [100, 'Student name cannot exceed 100 characters'],
    },
    studentEmail: {
      type: String,
      required: [true, 'Student email is required'],
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
      maxlength: [160, 'Email cannot exceed 160 characters'],
    },
    studentId: {
      type: String,
      trim: true,
      default: '',
      maxlength: [60, 'Student ID cannot exceed 60 characters'],
    },
  },
  { timestamps: true }
);

// Enforce duplicate registration prevention at the database level
registrationSchema.index({ eventId: 1, studentEmail: 1 }, { unique: true });

module.exports = mongoose.model('Registration', registrationSchema);
