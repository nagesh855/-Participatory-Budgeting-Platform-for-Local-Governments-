import mongoose from 'mongoose';

const { Schema } = mongoose;

const progressUpdateSchema = new Schema(
  {
    proposal: {
      type: Schema.Types.ObjectId,
      ref: 'Proposal',
      required: [true, 'Proposal reference is required'],
      index: true
    },
    milestone: {
      type: Schema.Types.ObjectId,
      ref: 'Milestone',
      index: true
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Author reference is required'],
      index: true
    },
    message: {
      type: String,
      required: [true, 'Update message is required'],
      trim: true,
      maxlength: [3000, 'Message cannot exceed 3000 characters']
    },
    photos: [
      {
        type: String,
        trim: true
      }
    ],
    percentComplete: {
      type: Number,
      min: 0,
      max: 100
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

progressUpdateSchema.index({ proposal: 1, createdAt: -1 });

progressUpdateSchema.post('save', async function emitProjectUpdate(doc) {
  try {
    const { getIO } = await import('../sockets/index.js');
    const io = getIO();
    io.to(`project:${doc.proposal.toString()}`).emit('project:update', {
      proposalId: doc.proposal.toString(), updateId: doc._id.toString(), message: doc.message,
      percentComplete: doc.percentComplete, createdAt: doc.createdAt
    });
    if (doc.wasNew) {
      const { ProjectFollower, Notification } = await import('./index.js');
      const followers = await ProjectFollower.find({ proposal: doc.proposal }).select('user').lean();
      if (followers.length) {
        await Notification.insertMany(followers.map(({ user }) => ({
          user, type: 'project_update', title: 'Project update', message: doc.message,
          link: `/projects/${doc.proposal}`, meta: { proposalId: doc.proposal.toString(), updateId: doc._id.toString() }
        })));
      }
    }
  } catch { /* Socket.IO may not be running in a worker or during startup. */ }
});

progressUpdateSchema.pre('save', function rememberNewDocument() { this.wasNew = this.isNew; });

export const ProgressUpdate = mongoose.model('ProgressUpdate', progressUpdateSchema);
