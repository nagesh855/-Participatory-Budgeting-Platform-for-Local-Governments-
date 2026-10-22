import mongoose from 'mongoose';

const { Schema } = mongoose;
const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  credentialId: { type: String, required: true, unique: true },
  publicKey: { type: Buffer, required: true, select: false },
  counter: { type: Number, required: true, default: 0 },
  transports: { type: [String], default: [] },
  deviceName: { type: String, trim: true, maxlength: 80 }
}, { timestamps: true });
schema.index({ user: 1, createdAt: -1 });
export const IdentityCredential = mongoose.model('IdentityCredential', schema);
