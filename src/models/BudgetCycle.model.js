import mongoose from 'mongoose';

const { Schema } = mongoose;

const dateWindowSchema = new Schema(
  {
    start: { type: Date, required: true },
    end: { type: Date, required: true }
  },
  { _id: false }
);

const votingConfigSchema = new Schema(
  {
    pointsPerVoter: { type: Number, default: 100, min: 1 },
    maxRankedChoices: { type: Number, default: 5, min: 1 },
    minCostPerProposal: { type: Number, default: 1000, min: 0 },
    maxCostPerProposal: { type: Number, default: 500000, min: 0 },
    requireIdentityVerification: { type: Boolean, default: false },
    identityMethods: {
      type: new Schema({
        webauthn: { type: Boolean, default: false },
        faceCheck: { type: Boolean, default: false },
        aadhaar: { type: Boolean, default: false },
        otpFallback: { type: Boolean, default: true }
      }, { _id: false }),
      default: () => ({})
    }
  },
  { _id: false }
);

const budgetCycleSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Budget cycle title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    fiscalYear: {
      type: String,
      required: [true, 'Fiscal year identifier is required (e.g., FY2026)'],
      trim: true,
      index: true
    },
    totalBudget: {
      type: Number,
      required: [true, 'Total budget allocation is required'],
      min: [0, 'Total budget must be non-negative']
    },
    proposalWindow: {
      type: dateWindowSchema,
      required: true
    },
    reviewWindow: {
      type: dateWindowSchema,
      required: true
    },
    votingWindow: {
      type: dateWindowSchema,
      required: true
    },
    fundingStart: {
      type: Date
    },
    status: {
      type: String,
      enum: {
        values: [
          'draft',
          'proposal_open',
          'review',
          'voting',
          'tallying',
          'funded',
          'implementation',
          'closed'
        ],
        message: '{VALUE} is not a valid budget cycle status'
      },
      default: 'draft',
      index: true
    },
    votingMethod: {
      type: String,
      enum: ['weighted', 'ranked_choice'],
      default: 'weighted',
      index: true
    },
    votingConfig: {
      type: votingConfigSchema,
      default: () => ({})
    },
    areas: [
      {
        type: String,
        trim: true
      }
    ],
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Indexes
budgetCycleSchema.index({ fiscalYear: 1, status: 1 });
budgetCycleSchema.index({ 'proposalWindow.start': 1, 'proposalWindow.end': 1 });
budgetCycleSchema.index({ 'votingWindow.start': 1, 'votingWindow.end': 1 });

/**
 * Virtual to compute current active stage based on current timestamp
 */
budgetCycleSchema.virtual('computedStage').get(function () {
  const now = new Date();
  if (this.status === 'draft') return 'draft';
  if (this.status === 'closed') return 'closed';
  if (this.proposalWindow?.start && this.proposalWindow?.end && now >= this.proposalWindow.start && now <= this.proposalWindow.end) {
    return 'proposal_submission';
  }
  if (this.reviewWindow?.start && this.reviewWindow?.end && now >= this.reviewWindow.start && now <= this.reviewWindow.end) {
    return 'official_review';
  }
  if (this.votingWindow?.start && this.votingWindow?.end && now >= this.votingWindow.start && now <= this.votingWindow.end) {
    return 'citizen_voting';
  }
  return this.status;
});

export const BudgetCycle = mongoose.model('BudgetCycle', budgetCycleSchema);
