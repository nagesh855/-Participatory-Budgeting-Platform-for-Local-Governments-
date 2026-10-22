import { userService } from '../services/user.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { Notification } from '../models/index.js';

/**
 * Update authenticated user's profile details
 * @route PATCH /api/v1/users/me
 * @access Protected
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const updatedUser = await userService.updateProfile(req.user._id, req.body);
  return new ApiResponse(200, updatedUser, 'Profile updated successfully').send(res);
});

export const listMyNotifications = asyncHandler(async (req, res) => {
  const limit = Math.min(20, Math.max(1, Number.parseInt(req.query.limit, 10) || 5));
  const notifications = await Notification.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return new ApiResponse(200, notifications, 'Recent notifications retrieved.').send(res);
});
