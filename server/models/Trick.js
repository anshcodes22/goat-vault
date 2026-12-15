const mongoose = require('mongoose');

const TrickSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Trick title is required'],
      trim: true
    },
    description: {
      type: String,
      default: '',
      trim: true
    },
    code: {
      type: String,
      default: ''
    },
    language: {
      type: String,
      default: 'C++',
      trim: true
    },
    tags: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);

// Regular indexes for performance
TrickSchema.index({ createdAt: -1 });
TrickSchema.index({ tags: 1 });
TrickSchema.index({ language: 1 });

module.exports = mongoose.model('Trick', TrickSchema);
