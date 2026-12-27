import mongoose from 'mongoose';

const STATUS_TTL_SECONDS = 24 * 60 * 60; // 24 hours

const statusSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['text', 'image', 'video'],
      required: true,
    },
    text: {
      type: String,
      trim: true,
      maxlength: 700,
      default: '',
    },
    backgroundColor: {
      type: String,
      default: '#008069',
    },
    mediaUrl: {
      type: String,
      default: '',
    },
    mediaMimeType: {
      type: String,
      default: '',
    },
    viewers: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        viewedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    createdAt: {
      type: Date,
      default: Date.now,
      // MongoDB TTL index: automatically removes documents 24 hours after createdAt
      expires: STATUS_TTL_SECONDS,
    },
  },
  {
    versionKey: false,
  }
);

statusSchema.index({ user: 1, createdAt: -1 });

export const STATUS_LIFETIME_MS = STATUS_TTL_SECONDS * 1000;

const Status = mongoose.model('Status', statusSchema);
export default Status;
