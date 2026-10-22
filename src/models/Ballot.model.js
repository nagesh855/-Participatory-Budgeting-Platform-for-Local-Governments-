import mongoose from 'mongoose';

const { Schema } = mongoose;

const allocationItemSchema = new Schema(
  {
    proposal: {
      type: Schema.Types.ObjectId,
      ref: 'Proposal',
      required: true
    },
    points: {
      type: Number,
      required: true,
      min: [0, 'Points allocation cannot be negative']
    }
  },
  { _id: false }
);

const rankingItemSchema = new Schema(
  {
    proposal: {
      type: Schema.Types.ObjectId,
      ref: 'Proposal',
      required: true
    },
    rank: {
      type: Number,
      required: true,
      min: [1, 'Rank must be at least 1']
    }
  },
  { _id: false }
);

const ballotSchema = new Schema(
  {
    cycle: {
      type: Schema.Types.ObjectId,
      ref: 'BudgetCycle',
      required: [true, 'Budget cycle reference is required'],
      index: true
    },
    voter: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true
    },
    method: {
      type: String,
      enum: ['weighted', 'ranked_choice'],
      required: [true, 'Voting method is required']
    },
    allocations: {
      type: [allocationItemSchema],
      default: []
    },
    rankings: {
      type: [rankingItemSchema],
      default: []
    },
    receiptHash: {
      type: String,
      required: [true, 'Receipt hash is required for ballot verification'],
      unique: true,
      index: true
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: 128
    },
    status: {
      type: String,
      enum: ['active', 'withdrawn'],
      default: 'active',
      index: true
    },
    castAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Legacy cycles keep voter linkage; identity-protected cycles create anonymous ballot records.
ballotSchema.index({ cycle: 1, voter: 1 }, { unique: true, sparse: true });
ballotSchema.index({ cycle: 1, status: 1 });
ballotSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

export const Ballot = mongoose.model('Ballot', ballotSchema);
