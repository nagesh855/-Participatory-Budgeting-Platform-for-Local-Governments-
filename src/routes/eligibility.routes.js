import { Router } from 'express';
import {
  submitEligibility,
  getMyEligibility,
  listEligibility,
  reviewDecision,
  reverify,
  getEligibilityById,
  getDocument
} from '../controllers/eligibility.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { uploadResidencyDoc } from '../middlewares/upload.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  submitEligibilitySchema,
  eligibilityQuerySchema,
  eligibilityDecisionSchema
} from '../validators/eligibility.validator.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Residency Eligibility
 *   description: Municipal residency proof submission, document verification, and official decisions
 */

/**
 * @swagger
 * /eligibility:
 *   post:
 *     summary: Submit residency verification proof document and address
 *     tags: [Residency Eligibility]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - document
 *               - documentType
 *               - address
 *             properties:
 *               document:
 *                 type: string
 *                 format: binary
 *                 description: PDF, JPG, or PNG document (max 5MB)
 *               documentType:
 *                 type: string
 *                 enum: [utility_bill, id_card, lease, other]
 *               address:
 *                 type: string
 *                 description: JSON string or object with line1, ward, area, city, postalCode
 *                 example: '{"line1":"123 Main St","ward":"Ward 1","area":"Downtown"}'
 *     responses:
 *       201:
 *         description: Document submitted and queued for review
 *       400:
 *         description: Validation error or invalid file type
 *       409:
 *         description: Existing pending request already in progress
 */
router.post(
  '/',
  authenticate,
  authorize('citizen'),
  uploadResidencyDoc,
  validate({ body: submitEligibilitySchema }),
  submitEligibility
);

/**
 * @swagger
 * /eligibility/me:
 *   get:
 *     summary: Get current residency verification status and expiry
 *     tags: [Residency Eligibility]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current eligibility status
 */
router.get('/me', authenticate, authorize('citizen'), getMyEligibility);

/**
 * @swagger
 * /eligibility:
 *   get:
 *     summary: List all residency verification requests
 *     tags: [Residency Eligibility]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected, expired]
 *       - in: query
 *         name: area
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Paginated list of verification requests
 *       403:
 *         description: Forbidden (Official/Admin only)
 */
router.get(
  '/',
  authenticate,
  authorize('official', 'admin'),
  validate({ query: eligibilityQuerySchema }),
  listEligibility
);

/**
 * @swagger
 * /eligibility/reverify:
 *   post:
 *     summary: Start re-verification when expired or address changed
 *     tags: [Residency Eligibility]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - document
 *               - documentType
 *               - address
 *             properties:
 *               document:
 *                 type: string
 *                 format: binary
 *               documentType:
 *                 type: string
 *                 enum: [utility_bill, id_card, lease, other]
 *               address:
 *                 type: string
 *     responses:
 *       201:
 *         description: Re-verification submitted successfully
 */
router.post(
  '/reverify',
  authenticate,
  authorize('citizen'),
  uploadResidencyDoc,
  validate({ body: submitEligibilitySchema }),
  reverify
);

/**
 * @swagger
 * /eligibility/{id}:
 *   get:
 *     summary: View details of a verification request
 *     tags: [Residency Eligibility]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Verification details
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Request not found
 */
router.get('/:id', authenticate, getEligibilityById);

/**
 * @swagger
 * /eligibility/{id}/decision:
 *   patch:
 *     summary: Official review decision (approve or reject)
 *     tags: [Residency Eligibility]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - decision
 *             properties:
 *               decision:
 *                 type: string
 *                 enum: [approved, rejected]
 *               note:
 *                 type: string
 *                 example: Verified utility bill against municipal water utility records.
 *     responses:
 *       200:
 *         description: Decision recorded, user updated, and audit logged
 *       400:
 *         description: Already decided or invalid input
 *       403:
 *         description: Forbidden
 */
router.patch(
  '/:id/decision',
  authenticate,
  authorize('official', 'admin'),
  validate({ body: eligibilityDecisionSchema }),
  reviewDecision
);

/**
 * @swagger
 * /eligibility/{id}/document:
 *   get:
 *     summary: Securely stream uploaded verification document
 *     tags: [Residency Eligibility]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Document file stream
 *       403:
 *         description: Forbidden
 *       404:
 *         description: File or request not found
 */
router.get('/:id/document', authenticate, getDocument);

export default router;
