import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const { Schema } = mongoose;

const addressSchema = new Schema(
  {
    line1: { type: String, trim: true },
    ward: { type: String, trim: true, index: true },
    area: { type: String, trim: true, index: true },
    city: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    geo: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0]
      }
    }
  },
  { _id: false }
);

const refreshTokenSchema = new Schema(
  {
    token: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'User name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address']
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters long'],
      select: false
    },
    role: {
      type: String,
      enum: {
        values: ['citizen', 'official', 'admin'],
        message: '{VALUE} is not a valid user role'
      },
      default: 'citizen',
      index: true
    },
    phone: {
      type: String,
      trim: true
    },
    address: {
      type: addressSchema,
      default: () => ({})
    },
    ageGroup: {
      type: String,
      enum: ['16-24', '25-39', '40-59', '60+', 'prefer_not_to_say'],
      default: 'prefer_not_to_say'
    },
    gender: {
      type: String,
      trim: true
    },
    isResidencyVerified: {
      type: Boolean,
      default: false,
      index: true
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      index: true
    },
    refreshTokens: {
      type: [refreshTokenSchema],
      select: false,
      default: []
    },
    passwordResetToken: {
      type: String,
      select: false
    },
    passwordResetExpires: {
      type: Date,
      select: false
    },
    preferredLanguage: {
      type: String,
      default: 'en',
      trim: true
    },
    lastLoginAt: {
      type: Date
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Indexes
userSchema.index({ 'address.geo': '2dsphere' });
userSchema.index({ role: 1, status: 1 });
userSchema.index({ 'address.area': 1, 'address.ward': 1 });

/**
 * Pre-save password hashing hook
 */
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

/**
 * Compare plain text candidate password with hashed password
 * @param {string} candidatePassword
 * @returns {Promise<boolean>}
 */
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.model('User', userSchema);
