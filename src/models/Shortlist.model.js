import mongoose from 'mongoose';

const { Schema } = mongoose;

const shortlistSchema = new Schema(
  {
    cycle: {
      type: Schema.Types.ObjectId,
      ref: 'BudgetCycle',
      required: [true, 'Budget cycle reference is required'],
      index: true
    },
    proposal: {
      type: Schema.Types.ObjectId,
      ref: 'Proposal',
      required: [true, 'Proposal reference is required'],
      index: true
    },
    addedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    order: {
      type: Number,
      default: 0,
      index: true
    },
    ballotVisible: {
      type: Boolean,
      default: true,
      index: true
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Compound unique index ensuring a proposal is shortlisted only once per cycle
shortlistSchema.index({ cycle: 1, proposal: 1 }, { unique: true });
shortlistSchema.index({ cycle: 1, order: 1 });

export const Shortlist = mongoose.model('Shortlist', shortlistSchema);
