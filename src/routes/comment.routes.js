import { Router } from 'express';
import {
  createComment,
  getComments,
  replyToComment,
  editComment,
  deleteComment,
  reportComment,
  toggleLike,
  listReports,
  resolveReport
} from '../controllers/comment.controller.js';
import { authenticate, authorize, requireVerifiedResident } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createCommentSchema,
  replyCommentSchema,
  editCommentSchema,
  reportCommentSchema,
  resolveReportSchema
} from '../validators/comment.validators.js';

const router = Router();

/**
 * Opportunistic auth: attach req.user if Authorization header is present,
 * but do not reject unauthenticated visitors.
 */
const opportunisticAuth = (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authenticate(req, _res, next);
  }
  next();
};

const officialOrAdmin = [authenticate, authorize('official', 'admin')];

// ═══════════════════════════════════════════════════════════════════════════
//  MODERATION / REPORTS (must come before /:id routes to avoid param collision)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * GET /comments/reports — official/admin: open reports
 */
router.get('/reports', ...officialOrAdmin, listReports);
router.get('/comments/reports', ...officialOrAdmin, listReports);

/**
 * PATCH /comments/reports/:reportId — official/admin: resolve or dismiss; hide or restore
 */
router.patch('/reports/:reportId', ...officialOrAdmin, validate(resolveReportSchema), resolveReport);
router.patch('/comments/reports/:reportId', ...officialOrAdmin, validate(resolveReportSchema), resolveReport);

// ═══════════════════════════════════════════════════════════════════════════
//  PROPOSAL COMMENTS (POST /proposals/:id/comments & GET /proposals/:id/comments)
// ═══════════════════════════════════════════════════════════════════════════

router
  .route('/proposals/:id/comments')
  .get(opportunisticAuth, getComments)
  .post(
    authenticate,
    requireVerifiedResident,
    validate(createCommentSchema),
    createComment
  );

// ═══════════════════════════════════════════════════════════════════════════
//  COMMENT LEVEL ACTIONS (Replies, Likes, Reports, Edits, Deletes)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * POST /comments/:id/replies — reply to top-level comment (verified resident)
 */
router.post(
  '/:id/replies',
  authenticate,
  requireVerifiedResident,
  validate(replyCommentSchema),
  replyToComment
);
router.post(
  '/comments/:id/replies',
  authenticate,
  requireVerifiedResident,
  validate(replyCommentSchema),
  replyToComment
);

/**
 * POST /comments/:id/report — report a comment (one per user)
 */
router.post(
  '/:id/report',
  authenticate,
  validate(reportCommentSchema),
  reportComment
);
router.post(
  '/comments/:id/report',
  authenticate,
  validate(reportCommentSchema),
  reportComment
);

/**
 * POST /comments/:id/like — toggle like
 */
router.post('/:id/like', authenticate, toggleLike);
router.post('/comments/:id/like', authenticate, toggleLike);

/**
 * PATCH /comments/:id — edit comment (author within 15 min window)
 * DELETE /comments/:id — delete comment (author, or official/admin as soft delete)
 */
router
  .route('/:id')
  .patch(
    authenticate,
    validate(editCommentSchema),
    editComment
  )
  .delete(
    authenticate,
    deleteComment
  );

router
  .route('/comments/:id')
  .patch(
    authenticate,
    validate(editCommentSchema),
    editComment
  )
  .delete(
    authenticate,
    deleteComment
  );

export default router;
