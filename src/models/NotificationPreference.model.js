import mongoose from 'mongoose';

const { Schema } = mongoose;

const notificationPreferenceSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      unique: true,
      index: true
    },
    email: {
      type: Boolean,
      default: true
    },
    inApp: {
      type: Boolean,
      default: true
    },
    types: {
      proposalStatus: { type: Boolean, default: true },
      voting: { type: Boolean, default: true },
      comments: { type: Boolean, default: true },
      progress: { type: Boolean, default: true },
      announcements: { type: Boolean, default: true }
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

export const NotificationPreference = mongoose.model(
  'NotificationPreference',
  notificationPreferenceSchema
);
