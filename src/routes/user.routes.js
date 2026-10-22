import { Router } from 'express';
import { updateProfile, listMyNotifications } from '../controllers/user.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { updateProfileSchema } from '../validators/user.validator.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: User profile and management endpoints
 */

/**
 * @swagger
 * /users/me:
 *   patch:
 *     summary: Update profile of authenticated user
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: Jane Doe
 *               phone:
 *                 type: string
 *                 example: "+1-555-9876"
 *               address:
 *                 type: object
 *                 properties:
 *                   line1:
 *                     type: string
 *                   ward:
 *                     type: string
 *                   area:
 *                     type: string
 *               ageGroup:
 *                 type: string
 *                 enum: ['16-24', '25-39', '40-59', '60+', 'prefer_not_to_say']
 *               preferredLanguage:
 *                 type: string
 *                 example: 'es'
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StandardResponse'
 *       400:
 *         description: Validation error or no fields supplied
 *       401:
 *         description: Unauthorized
 */
router.patch('/me', authenticate, validate({ body: updateProfileSchema }), updateProfile);
router.get('/notifications', authenticate, listMyNotifications);

export default router;
