import { Announcement, Notification, NotificationPreference, User } from '../models/index.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = { user: req.user._id };
  if (req.query.unread === 'true') filter.isRead = false;
  if (req.query.type) filter.type = req.query.type;
  const [data, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter)
  ]);
  return new ApiResponse(200, data, 'Notifications retrieved.', { page, limit, total, totalPages: Math.ceil(total / limit) }).send(res);
});

export const unreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({ user: req.user._id, isRead: false });
  return new ApiResponse(200, { count }, 'Unread count retrieved.').send(res);
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { isRead: true }, { new: true });
  if (!notification) return res.status(404).json({ success: false, message: 'Notification not found.' });
  return new ApiResponse(200, notification, 'Notification marked as read.').send(res);
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
  return new ApiResponse(200, { updated: result.modifiedCount }, 'All notifications marked as read.').send(res);
});

export const deleteNotification = asyncHandler(async (req, res) => {
  const result = await Notification.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!result.deletedCount) return res.status(404).json({ success: false, message: 'Notification not found.' });
  return new ApiResponse(200, { deleted: true }, 'Notification deleted.').send(res);
});

export const getPreferences = asyncHandler(async (req, res) => {
  const preference = await NotificationPreference.findOneAndUpdate(
    { user: req.user._id }, { $setOnInsert: { user: req.user._id } }, { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
  return new ApiResponse(200, preference, 'Notification preferences retrieved.').send(res);
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const preference = await NotificationPreference.findOneAndUpdate(
    { user: req.user._id }, { $set: { ...req.body, user: req.user._id } }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  return new ApiResponse(200, preference, 'Notification preferences updated.').send(res);
});

export const listAnnouncements = asyncHandler(async (req, res) => {
  const user = req.user;
  const filters = [{ audience: 'all' }];
  if (user.isResidencyVerified) filters.push({ audience: 'verified' });
  if (user.address?.area) filters.push({ audience: 'area', area: user.address.area });
  const data = await Announcement.find({ $or: filters }).sort({ createdAt: -1 }).limit(20).populate('sentBy', 'name').lean();
  return new ApiResponse(200, data, 'Announcements retrieved.').send(res);
});

export const createAnnouncement = asyncHandler(async (req, res) => {
  const { title, body, audience = 'all', area, cycle } = req.body;
  const announcement = await Announcement.create({ title, body, audience, ...(area ? { area } : {}), ...(cycle ? { cycle } : {}), sentBy: req.user._id });
  const userFilter = {};
  if (audience === 'verified') userFilter.isResidencyVerified = true;
  if (audience === 'area') userFilter['address.area'] = area;
  const recipients = await User.find(userFilter).select('_id').lean();
  const prefs = await NotificationPreference.find({ user: { $in: recipients.map(x => x._id) }, inApp: true, 'types.announcements': true }).select('user').lean();
  const recipientIds = prefs.map(x => x.user);
  if (recipientIds.length) {
    await Promise.all(recipientIds.map(user => Notification.create({ user, type: 'announcement', title, message: body, link: '/notifications', meta: { announcementId: announcement._id } })));
  }
  return res.status(201).json(new ApiResponse(201, announcement, `Announcement delivered to ${recipientIds.length} accounts.`));
});
