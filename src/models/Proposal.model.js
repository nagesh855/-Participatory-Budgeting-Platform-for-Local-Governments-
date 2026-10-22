import mongoose from 'mongoose';

const { Schema } = mongoose;

const locationSchema = new Schema(
  {
    address: { type: String, trim: true },
    area: { type: String, trim: true },
    geo: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0]
      }
    }
  },
  { _id: false }
);

const attachmentSchema = new Schema(
  {
    url: { type: String, required: true },
    name: { type: String, required: true },
    type: { type: String }, // e.g. 'image/jpeg', 'application/pdf'
    size: { type: Number } // size in bytes
  },
  { _id: false }
);

const historySchema = new Schema(
  {
    status: { type: String, required: true },
    by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
    note: { type: String, trim: true }
  },
  { _id: false }
);

const proposalSchema = new Schema(
  {
    cycle: {
      type: Schema.Types.ObjectId,
      ref: 'BudgetCycle',
      required: [true, 'Budget cycle reference is required'],
      index: true
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author user reference is required'],
      index: true
    },
    title: {
      type: String,
      required: [true, 'Proposal title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters']
    },
    description: {
      type: String,
      required: [true, 'Proposal detailed description is required'],
      trim: true,
      maxlength: [10000, 'Description cannot exceed 10000 characters']
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Proposal category is required'],
      index: true
    },
    estimatedCost: {
      type: Number,
      required: [true, 'Estimated project cost is required'],
      min: [0, 'Estimated cost must be non-negative']
    },
    location: {
      type: locationSchema,
      default: () => ({})
    },
    attachments: {
      type: [attachmentSchema],
      default: []
    },
    status: {
      type: String,
      enum: {
        values: [
          'draft',
          'submitted',
          'under_review',
          'changes_requested',
          'approved',
          'rejected',
          'shortlisted',
          'funded',
          'not_funded',
          'in_progress',
          'completed'
        ],
        message: '{VALUE} is not a valid proposal status'
      },
      default: 'draft',
      index: true
    },
    tags: [
      {
        type: String,
        trim: true,
        lowercase: true
      }
    ],
    supportersCount: {
      type: Number,
      default: 0,
      min: 0,
      index: true
    },
    commentsCount: {
      type: Number,
      default: 0,
      min: 0
    },
    aiMeta: {
      suggestedCategory: { type: Schema.Types.ObjectId, ref: 'Category' },
      qualityScore: { type: Number, min: 0, max: 100 },
      summary: { type: String, trim: true },
      detectedKeywords: [{ type: String, trim: true }]
    },
    history: {
      type: [historySchema],
      default: []
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Indexes
proposalSchema.index({ 'location.geo': '2dsphere' });
proposalSchema.index({ title: 'text', description: 'text', tags: 'text' });
proposalSchema.index({ cycle: 1, status: 1 });
proposalSchema.index({ cycle: 1, category: 1 });
proposalSchema.index({ author: 1, cycle: 1 });
proposalSchema.index({ 'location.area': 1 });

export const Proposal = mongoose.model('Proposal', proposalSchema);
