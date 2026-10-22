import mongoose from 'mongoose';

const { Schema } = mongoose;
const schema = new Schema({
  cycle: { type: Schema.Types.ObjectId, ref: 'BudgetCycle', required: true },
  voter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  castAt: { type: Date, default: Date.now, required: true }
}, { timestamps: false });
schema.index({ cycle: 1, voter: 1 }, { unique: true });
schema.index({ cycle: 1, castAt: -1 });
export const VoteParticipation = mongoose.model('VoteParticipation', schema);
