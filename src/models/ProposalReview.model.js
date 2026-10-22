import mongoose from 'mongoose';

const { Schema } = mongoose;

const feasibilitySchema = new Schema(
  {
    score: {
      type: Number,
      min: 0,
      max: 100
    },
    technical: { type: String, trim: true },
    legal: { type: String, trim: true },
    costNotes: { type: String, trim: true }
  },
  { _id: false }
);

const proposalReviewSchema = new Schema(
  {
    proposal: {
      type: Schema.Types.ObjectId,
      ref: 'Proposal',
      required: [true, 'Proposal reference is required'],
      index: true
    },
    cycle: {
      type: Schema.Types.ObjectId,
      ref: 'BudgetCycle',
      required: [true, 'Budget cycle reference is required'],
      index: true
    },
    assignedReviewers: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    feasibility: {
      type: feasibilitySchema,
      default: () => ({})
    },
    decision: {
      type: String,
      enum: {
        values: ['pending', 'approved', 'rejected', 'changes_requested'],
        message: '{VALUE} is not a valid review decision'
      },
      default: 'pending',
      index: true
    },
    decisionNote: {
      type: String,
      trim: true
    },
    decidedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    },
    decidedAt: {
      type: Date
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Indexes
proposalReviewSchema.index({ cycle: 1, decision: 1 });
proposalReviewSchema.index({ proposal: 1, cycle: 1 });

export const ProposalReview = mongoose.model('ProposalReview', proposalReviewSchema);
