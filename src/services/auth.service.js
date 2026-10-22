import { User, NotificationPreference, AuditLog } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateResetToken,
  hashToken
} from '../utils/token.js';
import { emailService } from './email.service.js';

class AuthService {
  /**
   * Register a new citizen account
   * Enforces citizen-only registration and 12 bcrypt salt rounds via User model pre-save hook.
   */
  async register(userData) {
    const { name, email, password, phone, address, ageGroup, gender, preferredLanguage } = userData;

    // Check email uniqueness
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      throw ApiError.conflict('An account with this email address already exists.');
    }

    // Citizens can only self-register as 'citizen'
    const user = await User.create({
      name,
      email,
      password,
      role: 'citizen',
      phone,
      address,
      ageGroup,
      gender,
      preferredLanguage: preferredLanguage || 'en',
      isResidencyVerified: false,
      status: 'active'
    });

    // Create default notification preferences
    await NotificationPreference.create({ user: user._id });

    // Generate authentication tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Save refresh token to user session store
    user.refreshTokens.push({
      token: refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });
    await user.save();

    const userObj = user.toObject();
    delete userObj.password;
    delete userObj.refreshTokens;

    return {
      user: userObj,
      accessToken,
      refreshToken
    };
  }

  /**
   * Authenticate user with email and password
   */
  async login({ email, password, ip = '', userAgent = '' }) {
    const user = await User.findOne({ email }).select('+password +refreshTokens');
    if (!user) {
      throw ApiError.unauthorized('Invalid email or password.');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw ApiError.unauthorized('Invalid email or password.');
    }

    if (user.status === 'suspended') {
      throw ApiError.forbidden(
        'Your account has been suspended. Please contact platform administration.'
      );
    }

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    // Clean expired refresh tokens and enforce maximum active sessions (max 5)
    const now = new Date();
    const validTokens = user.refreshTokens.filter((t) => t.expiresAt > now);

    validTokens.push({
      token: refreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    user.refreshTokens = validTokens.slice(-5);
    user.lastLoginAt = now;
    await user.save();

    // Audit log login session
    await AuditLog.create({
      actor: user._id,
      action: 'USER_LOGIN',
      entity: 'User',
      entityId: user._id,
      ip,
      userAgent
    });

    const userObj = user.toObject();
    delete userObj.password;
    delete userObj.refreshTokens;

    return {
      user: userObj,
      accessToken,
      refreshToken
    };
  }

  /**
   * Refresh access token with automatic reuse detection and token rotation
   */
  async refreshToken(incomingRefreshToken) {
    if (!incomingRefreshToken) {
      throw ApiError.unauthorized('Refresh token is required.');
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(incomingRefreshToken);
    } catch {
      throw ApiError.unauthorized('Invalid or expired refresh token.');
    }

    const user = await User.findById(decoded.id).select('+refreshTokens');
    if (!user) {
      throw ApiError.unauthorized('User not found.');
    }

    if (user.status === 'suspended') {
      throw ApiError.forbidden('Account is suspended.');
    }

    const tokenIndex = user.refreshTokens.findIndex((t) => t.token === incomingRefreshToken);

    // Reuse detection: Token decoded validly but is missing from user document!
    // This indicates potential token theft or replay attack.
    if (tokenIndex === -1) {
      user.refreshTokens = [];
      await user.save();
      throw ApiError.forbidden(
        'Refresh token reuse detected! All active sessions have been terminated for security. Please log in again.'
      );
    }

    // Rotate tokens: Remove old refresh token and append a fresh one
    user.refreshTokens.splice(tokenIndex, 1);

    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);

    user.refreshTokens.push({
      token: newRefreshToken,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    await user.save();

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken
    };
  }

  /**
   * Invalidate active refresh token on logout
   */
  async logout(userId, refreshToken) {
    if (!refreshToken) return true;

    const user = await User.findById(userId).select('+refreshTokens');
    if (!user) return true;

    user.refreshTokens = user.refreshTokens.filter((t) => t.token !== refreshToken);
    await user.save();
    return true;
  }

  /**
   * Retrieve authenticated user profile
   */
  async getMe(userId) {
    const user = await User.findById(userId);
    if (!user) {
      throw ApiError.notFound('User profile not found.');
    }
    return user;
  }

  /**
   * Change user password securely and revoke all existing sessions
   */
  async changePassword({ userId, currentPassword, newPassword, ip = '', userAgent = '' }) {
    const user = await User.findById(userId).select('+password +refreshTokens');
    if (!user) {
      throw ApiError.notFound('User not found.');
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw ApiError.badRequest('Current password is incorrect.');
    }

    user.password = newPassword;
    user.refreshTokens = []; // Revoke all sessions on password change
    await user.save();

    // Audit log entry for sensitive action
    await AuditLog.create({
      actor: user._id,
      action: 'PASSWORD_CHANGE',
      entity: 'User',
      entityId: user._id,
      ip,
      userAgent
    });

    return true;
  }

  /**
   * Generate password reset token and dispatch email
   */
  async forgotPassword(email) {
    const user = await User.findOne({ email }).select('+passwordResetToken +passwordResetExpires');
    // Prevent email enumeration: return success even if user does not exist
    if (!user) {
      return { message: 'If that email address is registered, password reset instructions have been sent.' };
    }

    const { rawToken, hashedToken, expiresAt } = generateResetToken(1); // 1 hour validity

    user.passwordResetToken = hashedToken;
    user.passwordResetExpires = expiresAt;
    await user.save();

    await emailService.sendPasswordResetEmail(user.email, rawToken, user.name);

    return {
      message: 'If that email address is registered, password reset instructions have been sent.',
      ...(process.env.NODE_ENV !== 'production' ? { resetToken: rawToken } : {})
    };
  }

  /**
   * Reset password with valid reset token
   */
  async resetPassword({ token, newPassword, ip = '', userAgent = '' }) {
    const hashedToken = hashToken(token);

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() }
    }).select('+refreshTokens');

    if (!user) {
      throw ApiError.badRequest('Password reset token is invalid or has expired.');
    }

    user.password = newPassword;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshTokens = []; // Clear all sessions
    await user.save();

    await AuditLog.create({
      actor: user._id,
      action: 'PASSWORD_RESET',
      entity: 'User',
      entityId: user._id,
      ip,
      userAgent
    });

    return true;
  }
}

export const authService = new AuthService();
