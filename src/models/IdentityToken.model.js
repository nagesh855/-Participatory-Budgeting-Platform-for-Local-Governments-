import mongoose from 'mongoose';

const { Schema } = mongoose;
const schema = new Schema({
  jtiHash: { type: String, required: true, unique: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  cycle: { type: Schema.Types.ObjectId, ref: 'BudgetCycle', required: true, index: true },
  method: { type: String, enum: ['webauthn', 'face', 'aadhaar', 'otp'], required: true },
  expiresAt: { type: Date, required: true },
  usedAt: { type: Date, default: null }
}, { timestamps: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
schema.index({ cycle: 1, user: 1, usedAt: 1 });
export const IdentityToken = mongoose.model('IdentityToken', schema);
