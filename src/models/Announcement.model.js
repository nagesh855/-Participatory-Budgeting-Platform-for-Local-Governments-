import mongoose from 'mongoose';

const { Schema } = mongoose;

const announcementSchema = new Schema(
  {
    cycle: {
      type: Schema.Types.ObjectId,
      ref: 'BudgetCycle',
      index: true
    },
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    body: {
      type: String,
      required: [true, 'Announcement body is required'],
      trim: true
    },
    audience: {
      type: String,
      enum: {
        values: ['all', 'verified', 'area'],
        message: '{VALUE} is not a valid audience filter'
      },
      default: 'all',
      index: true
    },
    area: {
      type: String,
      trim: true
    },
    sentBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Sender reference is required']
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

announcementSchema.index({ audience: 1, createdAt: -1 });
announcementSchema.index({ cycle: 1, createdAt: -1 });

export const Announcement = mongoose.model('Announcement', announcementSchema);
