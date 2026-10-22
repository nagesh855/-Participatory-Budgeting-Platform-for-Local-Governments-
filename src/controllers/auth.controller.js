import { authService } from '../services/auth.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { env } from '../config/env.js';

/**
 * Common cookie options for refresh tokens
 */
const getRefreshTokenCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'strict' : 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days in ms
});

const getClearCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'strict' : 'lax'
});

/**
 * Register a new citizen account
 * @route POST /api/v1/auth/register
 * @access Public
 */
export const register = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.register(req.body);

  // Set httpOnly refresh token cookie
  res.cookie('refreshToken', refreshToken, getRefreshTokenCookieOptions());

  return new ApiResponse(
    201,
    { user, accessToken },
    'Citizen registration completed successfully'
  ).send(res);
});

/**
 * Authenticate user with credentials
 * @route POST /api/v1/auth/login
 * @access Public
 */
export const login = asyncHandler(async (req, res) => {
  const { user, accessToken, refreshToken } = await authService.login({
    email: req.body.email,
    password: req.body.password,
    ip: req.ip,
    userAgent: req.get('user-agent')
  });

  // Set httpOnly refresh token cookie
  res.cookie('refreshToken', refreshToken, getRefreshTokenCookieOptions());

  return new ApiResponse(
    200,
    { user, accessToken },
    'User logged in successfully'
  ).send(res);
});

/**
 * Refresh expired access token with reuse detection
 * @route POST /api/v1/auth/refresh-token
 * @access Public
 */
export const refreshToken = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  const { accessToken, refreshToken: newRefreshToken } = await authService.refreshToken(token);

  // Rotate cookie with new refresh token
  res.cookie('refreshToken', newRefreshToken, getRefreshTokenCookieOptions());

  return new ApiResponse(
    200,
    { accessToken },
    'Access token refreshed successfully'
  ).send(res);
});

/**
 * Invalidate refresh token and clear cookies
 * @route POST /api/v1/auth/logout
 * @access Protected
 */
export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  await authService.logout(req.user._id, token);

  res.clearCookie('refreshToken', getClearCookieOptions());

  return new ApiResponse(200, null, 'Logged out successfully').send(res);
});

/**
 * Get profile of currently authenticated user
 * @route GET /api/v1/auth/me
 * @access Protected
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getMe(req.user._id);
  return new ApiResponse(200, user, 'Current authenticated user profile').send(res);
});

/**
 * Change authenticated user's password
 * @route PATCH /api/v1/auth/change-password
 * @access Protected
 */
export const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword({
    userId: req.user._id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
    ip: req.ip,
    userAgent: req.get('user-agent')
  });

  // Invalidate cookie session on password change
  res.clearCookie('refreshToken', getClearCookieOptions());

  return new ApiResponse(
    200,
    null,
    'Password changed successfully. Please log in again with your new credentials.'
  ).send(res);
});

/**
 * Request password reset token
 * @route POST /api/v1/auth/forgot-password
 * @access Public
 */
export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.forgotPassword(req.body.email);
  return new ApiResponse(200, result, result.message).send(res);
});

/**
 * Reset password via one-time token
 * @route POST /api/v1/auth/reset-password/:token
 * @access Public
 */
export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword({
    token: req.params.token,
    newPassword: req.body.password,
    ip: req.ip,
    userAgent: req.get('user-agent')
  });

  return new ApiResponse(
    200,
    null,
    'Password has been reset successfully. You may now log in.'
  ).send(res);
});
