import mongoose from 'mongoose';

const { Schema } = mongoose;

const expenseSchema = new Schema(
  {
    proposal: {
      type: Schema.Types.ObjectId,
      ref: 'Proposal',
      required: [true, 'Proposal reference is required'],
      index: true
    },
    allocation: {
      type: Schema.Types.ObjectId,
      ref: 'FundAllocation'
    },
    milestone: {
      type: Schema.Types.ObjectId,
      ref: 'Milestone'
    },
    amount: {
      type: Number,
      required: [true, 'Expense amount is required'],
      min: [0, 'Expense amount cannot be negative']
    },
    vendor: {
      type: String,
      required: [true, 'Vendor / Contractor name is required'],
      trim: true
    },
    description: {
      type: String,
      required: [true, 'Expense description is required'],
      trim: true
    },
    receiptUrl: {
      type: String,
      trim: true
    },
    date: {
      type: Date,
      default: Date.now,
      required: true
    },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Official/Admin recorder reference is required']
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

expenseSchema.index({ proposal: 1, date: -1 });
expenseSchema.index({ allocation: 1 });
expenseSchema.index({ milestone: 1 });

export const Expense = mongoose.model('Expense', expenseSchema);
