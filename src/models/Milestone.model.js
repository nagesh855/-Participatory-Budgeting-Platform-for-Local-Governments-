import mongoose from 'mongoose';

const { Schema } = mongoose;

const delayFlagSchema = new Schema(
  {
    isDelayed: { type: Boolean, default: false },
    reason: { type: String, trim: true },
    flaggedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    flaggedAt: { type: Date }
  },
  { _id: false }
);

const milestoneSchema = new Schema(
  {
    proposal: {
      type: Schema.Types.ObjectId,
      ref: 'Proposal',
      required: [true, 'Proposal reference is required'],
      index: true
    },
    title: {
      type: String,
      required: [true, 'Milestone title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    description: {
      type: String,
      trim: true
    },
    plannedDate: {
      type: Date,
      required: [true, 'Planned completion date is required']
    },
    completedDate: {
      type: Date
    },
    percentComplete: {
      type: Number,
      min: 0,
      max: 100,
      default: 0
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'in_progress', 'completed', 'delayed', 'blocked'],
        message: '{VALUE} is not a valid milestone status'
      },
      default: 'pending',
      index: true
    },
    budget: {
      type: Number,
      min: 0
    },
    linkedExpenses: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Expense'
      }
    ],
    delayFlag: {
      type: delayFlagSchema,
      default: () => ({ isDelayed: false })
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

milestoneSchema.index({ proposal: 1, status: 1 });
milestoneSchema.index({ proposal: 1, plannedDate: 1 });

export const Milestone = mongoose.model('Milestone', milestoneSchema);
