import mongoose from 'mongoose';

const { Schema } = mongoose;

const commentReportSchema = new Schema(
  {
    comment: {
      type: Schema.Types.ObjectId,
      ref: 'Comment',
      required: [true, 'Comment reference is required'],
      index: true
    },
    reportedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter reference is required'],
      index: true
    },
    reason: {
      type: String,
      required: [true, 'Report reason is required'],
      trim: true,
      maxlength: [500, 'Reason cannot exceed 500 characters']
    },
    status: {
      type: String,
      enum: {
        values: ['open', 'resolved', 'dismissed'],
        message: '{VALUE} is not a valid report status'
      },
      default: 'open',
      index: true
    },
    resolvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

commentReportSchema.index({ comment: 1, reportedBy: 1 }, { unique: true });
commentReportSchema.index({ status: 1, createdAt: -1 });

export const CommentReport = mongoose.model('CommentReport', commentReportSchema);
