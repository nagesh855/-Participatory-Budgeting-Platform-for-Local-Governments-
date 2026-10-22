import mongoose from 'mongoose';

const { Schema } = mongoose;

const systemSettingSchema = new Schema(
  {
    key: {
      type: String,
      required: [true, 'Setting key is required'],
      unique: true,
      trim: true,
      index: true
    },
    value: {
      type: Schema.Types.Mixed,
      required: [true, 'Setting value is required']
    },
    description: {
      type: String,
      trim: true
    },
    updatedBy: {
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

export const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);
