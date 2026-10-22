import mongoose from 'mongoose';

const { Schema } = mongoose;

const fundAllocationSchema = new Schema(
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
    amountAllocated: {
      type: Number,
      required: [true, 'Allocated funding amount is required'],
      min: [0, 'Allocated amount cannot be negative']
    },
    rank: {
      type: Number,
      required: [true, 'Final voting rank is required'],
      min: [1, 'Rank must be at least 1']
    },
    allocatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Official/Admin user reference is required']
    },
    status: {
      type: String,
      enum: {
        values: ['allocated', 'released', 'revoked'],
        message: '{VALUE} is not a valid allocation status'
      },
      default: 'allocated',
      index: true
    },
    note: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

fundAllocationSchema.index({ cycle: 1, proposal: 1 }, { unique: true });
fundAllocationSchema.index({ cycle: 1, rank: 1 });

export const FundAllocation = mongoose.model('FundAllocation', fundAllocationSchema);
