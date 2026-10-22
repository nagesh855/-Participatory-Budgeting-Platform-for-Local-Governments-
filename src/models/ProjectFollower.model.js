import mongoose from 'mongoose';

const projectFollowerSchema = new mongoose.Schema({
  proposal: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true }
}, { timestamps: true });
projectFollowerSchema.index({ proposal: 1, user: 1 }, { unique: true });
export const ProjectFollower = mongoose.model('ProjectFollower', projectFollowerSchema);
