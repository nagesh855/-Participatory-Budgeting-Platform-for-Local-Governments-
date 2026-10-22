import mongoose from 'mongoose';

const { Schema } = mongoose;
const schema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  ciphertext: { type: String, required: true, select: false },
  iv: { type: String, required: true, select: false },
  authTag: { type: String, required: true, select: false },
  algorithm: { type: String, required: true, default: 'aes-256-gcm' }
}, { timestamps: true });
export const FaceTemplate = mongoose.model('FaceTemplate', schema);
