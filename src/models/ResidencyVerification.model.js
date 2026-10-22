import mongoose from 'mongoose';

const { Schema } = mongoose;

const submittedAddressSchema = new Schema(
  {
    line1: { type: String, trim: true },
    ward: { type: String, trim: true },
    area: { type: String, trim: true },
    city: { type: String, trim: true },
    postalCode: { type: String, trim: true }
  },
  { _id: false }
);

const residencyVerificationSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true
    },
    documentType: {
      type: String,
      enum: {
        values: ['utility_bill', 'id_card', 'lease', 'other'],
        message: '{VALUE} is not a valid document type'
      },
      required: [true, 'Document type is required']
    },
    documentUrl: {
      type: String,
      required: [true, 'Document file URL is required']
    },
    addressSubmitted: {
      type: submittedAddressSchema,
      required: true
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'approved', 'rejected', 'expired'],
        message: '{VALUE} is not a valid verification status'
      },
      default: 'pending',
      index: true
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    },
    reviewNote: {
      type: String,
      trim: true
    },
    expiresAt: {
      type: Date
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

residencyVerificationSchema.index({ user: 1, status: 1 });
residencyVerificationSchema.index({ status: 1, createdAt: -1 });

export const ResidencyVerification = mongoose.model(
  'ResidencyVerification',
  residencyVerificationSchema
);
