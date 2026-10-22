import { Router } from 'express';
import {
  createProposal,
  listProposals,
  getMyProposals,
  getProposalProgress,
  getMySupportedProposals,
  getStatsByCategory,
  getProposal,
  updateProposal,
  submitProposal,
  deleteProposal,
  addAttachments,
  removeAttachment,
  addSupport,
  removeSupport
} from '../controllers/proposal.controller.js';
import { authenticate, authorize, requireVerifiedResident } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { uploadProposalAttachments } from '../middlewares/upload.middleware.js';
import { createProposalSchema, updateProposalSchema } from '../validators/proposal.validators.js';
import { createComment, getComments } from '../controllers/comment.controller.js';
import { createCommentSchema } from '../validators/comment.validators.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: Proposals
 *     description: Proposal lifecycle — create, view, edit, attach files, support, stats
 */

// ─────────────────────────────────────────────────────────────────────────────
// COLLECTION ROUTES  /proposals
// ─────────────────────────────────────────────────────────────────────────────

router
  .route('/')
  /**
   * GET /proposals — public (optional auth for richer filtering)
   * Officials/admins see draft proposals too.
   */
  .get(
    (req, _res, next) => {
      // Opportunistic auth: attach user if token present, but don't block unauthenticated
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        return authenticate(req, _res, next);
      }
      next();
    },
    listProposals
  )
  /**
   * POST /proposals — citizen only (must be verified resident)
   */
  .post(
    authenticate,
    authorize('citizen'),
    requireVerifiedResident,
    validate(createProposalSchema),
    createProposal
  );

// ─────────────────────────────────────────────────────────────────────────────
// STATIC NAMED ROUTES  (must be defined BEFORE /:id to avoid conflicts)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /proposals/mine — authenticated user's own proposals
 */
router.get('/mine', authenticate, getMyProposals);
router.get('/supported/me', authenticate, authorize('citizen'), getMySupportedProposals);
router.get('/:id/progress', getProposalProgress);

/**
 * GET /proposals/stats/by-category?cycle=<cycleId>
 */
router.get('/stats/by-category', getStatsByCategory);

// ─────────────────────────────────────────────────────────────────────────────
// INSTANCE ROUTES  /proposals/:id
// ─────────────────────────────────────────────────────────────────────────────

router
  .route('/:id')
  /**
   * GET /proposals/:id — public (optional auth; drafts guarded in service)
   */
  .get(
    (req, _res, next) => {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        return authenticate(req, _res, next);
      }
      next();
    },
    getProposal
  )
  /**
   * PATCH /proposals/:id — owner only; draft or changes_requested
   */
  .patch(
    authenticate,
    authorize('citizen', 'official', 'admin'),
    validate(updateProposalSchema),
    updateProposal
  )
  /**
   * DELETE /proposals/:id — owner or admin; smart soft/hard delete
   */
  .delete(
    authenticate,
    authorize('citizen', 'official', 'admin'),
    deleteProposal
  );

// ─────────────────────────────────────────────────────────────────────────────
// ACTION ROUTES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /proposals/:id/submit — transition draft → submitted
 */
router.post(
  '/:id/submit',
  authenticate,
  authorize('citizen'),
  requireVerifiedResident,
  submitProposal
);

// ─────────────────────────────────────────────────────────────────────────────
// ATTACHMENT ROUTES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /proposals/:id/attachments — upload up to 5 files
 * Multer runs before the controller; Multer errors are caught by the global error handler.
 */
router.post(
  '/:id/attachments',
  authenticate,
  authorize('citizen', 'official', 'admin'),
  uploadProposalAttachments,
  addAttachments
);

/**
 * DELETE /proposals/:id/attachments/:fileId — remove one attachment
 */
router.delete(
  '/:id/attachments/:fileId',
  authenticate,
  authorize('citizen', 'official', 'admin'),
  removeAttachment
);

// ─────────────────────────────────────────────────────────────────────────────
// SUPPORT ROUTES (pre-vote signal — one per user)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /proposals/:id/support — add support
 */
router.post(
  '/:id/support',
  authenticate,
  authorize('citizen'),
  requireVerifiedResident,
  addSupport
);

/**
 * DELETE /proposals/:id/support — withdraw support
 */
router.delete(
  '/:id/support',
  authenticate,
  authorize('citizen'),
  removeSupport
);

// ─────────────────────────────────────────────────────────────────────────────
// COMMENT ROUTES
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /proposals/:id/comments — threaded, paginated, sorted comments
 * POST /proposals/:id/comments — create top-level comment (verified resident)
 */
router
  .route('/:id/comments')
  .get(
    (req, _res, next) => {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        return authenticate(req, _res, next);
      }
      next();
    },
    getComments
  )
  .post(
    authenticate,
    requireVerifiedResident,
    validate(createCommentSchema),
    createComment
  );

export default router;
