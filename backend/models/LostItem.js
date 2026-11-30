const mongoose = require('mongoose');

const lostItemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: [true, 'Item report type (lost or found) is required'],
      enum: {
        values: ['lost', 'found'],
        message: 'Type must be either lost or found',
      },
    },
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      minlength: [2, 'Item name must be at least 2 characters'],
      maxlength: [140, 'Item name cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      minlength: [2, 'Location must be at least 2 characters'],
      maxlength: [160, 'Location cannot exceed 160 characters'],
    },
    contactDetails: {
      type: String,
      required: [true, 'Contact details are required'],
      trim: true,
      minlength: [3, 'Contact details must be at least 3 characters'],
      maxlength: [160, 'Contact details cannot exceed 160 characters'],
    },
    status: {
      type: String,
      enum: ['open', 'resolved'],
      default: 'open',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LostItem', lostItemSchema);
