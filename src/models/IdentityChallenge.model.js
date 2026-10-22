import mongoose from 'mongoose';

const { Schema } = mongoose;
const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  cycle: { type: Schema.Types.ObjectId, ref: 'BudgetCycle', default: null },
  method: { type: String, enum: ['webauthn', 'face', 'aadhaar', 'otp'], required: true },
  purpose: { type: String, enum: ['register', 'authenticate', 'aadhaar_otp', 'otp'], required: true },
  challenge: { type: String, required: true },
  attempts: { type: Number, default: 0, min: 0 },
  expiresAt: { type: Date, required: true }
}, { timestamps: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
schema.index({ user: 1, method: 1, purpose: 1, createdAt: -1 });
export const IdentityChallenge = mongoose.model('IdentityChallenge', schema);
