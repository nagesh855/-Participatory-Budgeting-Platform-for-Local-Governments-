import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';

class UserService {
  /**
   * Update citizen/official profile
   * @param {string} userId
   * @param {object} updateData
   */
  async updateProfile(userId, updateData) {
    const allowedFields = [
      'name',
      'phone',
      'address',
      'ageGroup',
      'gender',
      'preferredLanguage'
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (updateData[key] !== undefined) {
        updates[key] = updateData[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      throw ApiError.badRequest('No valid profile fields provided for update.');
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      throw ApiError.notFound('User profile not found.');
    }

    return updatedUser;
  }
}

export const userService = new UserService();
