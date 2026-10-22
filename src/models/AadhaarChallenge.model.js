import mongoose from 'mongoose';

const { Schema } = mongoose;
const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  cycle: { type: Schema.Types.ObjectId, ref: 'BudgetCycle', required: true, index: true },
  providerRef: { type: String, required: true, unique: true },
  last4: { type: String, required: true, minlength: 4, maxlength: 4 },
  attempts: { type: Number, default: 0, min: 0 },
  resendAt: { type: Date, required: true },
  lockedAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true }
}, { timestamps: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AadhaarChallenge = mongoose.model('AadhaarChallenge', schema);
