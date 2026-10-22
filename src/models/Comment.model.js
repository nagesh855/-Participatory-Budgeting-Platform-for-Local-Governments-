import mongoose from 'mongoose';

const { Schema } = mongoose;

const commentSchema = new Schema(
  {
    proposal: {
      type: Schema.Types.ObjectId,
      ref: 'Proposal',
      required: [true, 'Proposal reference is required'],
      index: true
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author reference is required'],
      index: true
    },
    parent: {
      type: Schema.Types.ObjectId,
      ref: 'Comment',
      default: null,
      index: true
    },
    body: {
      type: String,
      required: [true, 'Comment content is required'],
      trim: true,
      maxlength: [2000, 'Comment cannot exceed 2000 characters']
    },
    status: {
      type: String,
      enum: {
        values: ['visible', 'hidden', 'removed'],
        message: '{VALUE} is not a valid comment status'
      },
      default: 'visible',
      index: true
    },
    editedAt: {
      type: Date
    },
    likes: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User'
      }
    ],
    reportCount: {
      type: Number,
      default: 0,
      min: 0,
      index: true
    },
    aiToxicityScore: {
      type: Number,
      min: 0,
      max: 1
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Indexes
commentSchema.index({ proposal: 1, parent: 1, createdAt: -1 });
commentSchema.index({ proposal: 1, status: 1 });

commentSchema.virtual('likesCount').get(function () {
  return this.likes?.length || 0;
});

export const Comment = mongoose.model('Comment', commentSchema);
