import mongoose from 'mongoose';

const { Schema } = mongoose;

const reportSchema = new Schema(
  {
    cycle: {
      type: Schema.Types.ObjectId,
      ref: 'BudgetCycle',
      required: [true, 'Budget cycle reference is required'],
      index: true
    },
    type: {
      type: String,
      required: [true, 'Report type is required'],
      trim: true,
      index: true
    },
    data: {
      type: Schema.Types.Mixed,
      required: [true, 'Report snapshot data is required']
    },
    summary: {
      type: String,
      trim: true
    },
    isPublished: {
      type: Boolean,
      default: false,
      index: true
    },
    publishedAt: {
      type: Date
    },
    generatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Generating user reference is required']
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

reportSchema.index({ cycle: 1, type: 1, isPublished: 1 });

export const Report = mongoose.model('Report', reportSchema);
