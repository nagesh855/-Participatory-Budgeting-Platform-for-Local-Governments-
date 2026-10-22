import { Router } from 'express';
import Joi from 'joi';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createAnnouncement, deleteNotification, getPreferences, listAnnouncements, listNotifications, markAllNotificationsRead, markNotificationRead, unreadCount, updatePreferences } from '../controllers/notification.controller.js';

const router = Router();
const objectId = Joi.string().pattern(/^[a-f\d]{24}$/i);
const preferenceSchema = Joi.object({
  email: Joi.boolean(), inApp: Joi.boolean(),
  types: Joi.object({ proposalStatus: Joi.boolean(), voting: Joi.boolean(), comments: Joi.boolean(), progress: Joi.boolean(), announcements: Joi.boolean() }).min(1)
}).min(1);
const announcementSchema = Joi.object({
  title: Joi.string().trim().min(1).max(200).required(), body: Joi.string().trim().min(1).max(5000).required(),
  audience: Joi.string().valid('all', 'verified', 'area').default('all'), area: Joi.string().trim().when('audience', { is: 'area', then: Joi.required(), otherwise: Joi.optional() }),
  cycle: objectId.optional()
});

router.use(authenticate);
router.get('/', listNotifications);
router.get('/unread-count', unreadCount);
router.patch('/read-all', markAllNotificationsRead);
router.get('/preferences', getPreferences);
router.put('/preferences', validate({ body: preferenceSchema }), updatePreferences);
router.get('/announcements', listAnnouncements);
router.post('/announcements', authorize('official', 'admin'), validate({ body: announcementSchema }), createAnnouncement);
router.patch('/:id/read', validate({ params: Joi.object({ id: objectId.required() }) }), markNotificationRead);
router.delete('/:id', validate({ params: Joi.object({ id: objectId.required() }) }), deleteNotification);

export default router;
