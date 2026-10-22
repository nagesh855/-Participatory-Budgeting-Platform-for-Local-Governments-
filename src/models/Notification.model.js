import mongoose from 'mongoose';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recipient user reference is required'],
      index: true
    },
    type: {
      type: String,
      required: [true, 'Notification type is required'],
      trim: true
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true
    },
    message: {
      type: String,
      required: [true, 'Notification message is required'],
      trim: true
    },
    link: {
      type: String,
      trim: true
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true
    },
    channel: {
      type: String,
      enum: ['in_app', 'email', 'push'],
      default: 'in_app'
    },
    meta: {
      type: Schema.Types.Mixed,
      default: () => ({})
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

notificationSchema.post('save', function (notification) {
  try {
    // Loaded lazily to keep the model independent from socket initialization order.
    import('../sockets/index.js').then(({ getIO }) => {
      getIO().to(`user:${notification.user.toString()}`).emit('notification:new', notification.toObject());
    }).catch(() => {});
  } catch { /* Notifications remain persisted when realtime is unavailable. */ }
});

notificationSchema.post('insertMany', function (notifications, next) {
  try {
    import('../sockets/index.js').then(({ getIO }) => {
      for (const notification of notifications || []) {
        getIO().to(`user:${notification.user.toString()}`).emit('notification:new', notification.toObject?.() || notification);
      }
    }).catch(() => {});
  } catch { /* Bulk-created notifications remain available in the inbox. */ }
  next();
});

export const Notification = mongoose.model('Notification', notificationSchema);
