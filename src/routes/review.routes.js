import { Router } from 'express';
import {
  getReviewQueue,
  assignReviewers,
  submitFeasibility,
  renderDecision,
  bulkDecision,
  getReviewHistory,
  getShortlist,
  addToShortlist,
  removeFromShortlist,
  reorderShortlist
} from '../controllers/review.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  assignReviewersSchema,
  feasibilitySchema,
  reviewDecisionSchema,
  bulkDecisionSchema,
  addToShortlistSchema,
  reorderShortlistSchema
} from '../validators/review.validators.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: Reviews
 *     description: Proposal review workflow (official/admin)
 *   - name: Shortlist
 *     description: Ballot / shortlist management
 */

// Middleware shorthand: official or admin
const officialOrAdmin = [authenticate, authorize('official', 'admin')];

// ═══════════════════════════════════════════════════════════════════════════
//  REVIEW ROUTES  /reviews
// ═══════════════════════════════════════════════════════════════════════════

// Static routes first

/**
 * GET /reviews/queue — paginated review queue
 */
router.get('/reviews/queue', ...officialOrAdmin, getReviewQueue);

/**
 * POST /reviews/bulk-decision — bulk approve/reject/changes_requested
 */
router.post(
  '/reviews/bulk-decision',
  ...officialOrAdmin,
  validate(bulkDecisionSchema),
  bulkDecision
);

// Parameterised routes

/**
 * GET /reviews/:proposalId — full review history
 */
router.get('/reviews/:proposalId', ...officialOrAdmin, getReviewHistory);

/**
 * POST /reviews/:proposalId/assign — assign reviewer(s)
 */
router.post(
  '/reviews/:proposalId/assign',
  ...officialOrAdmin,
  validate(assignReviewersSchema),
  assignReviewers
);

/**
 * POST /reviews/:proposalId/feasibility — submit feasibility assessment
 */
router.post(
  '/reviews/:proposalId/feasibility',
  ...officialOrAdmin,
  validate(feasibilitySchema),
  submitFeasibility
);

/**
 * PATCH /reviews/:proposalId/decision — render decision
 */
router.patch(
  '/reviews/:proposalId/decision',
  ...officialOrAdmin,
  validate(reviewDecisionSchema),
  renderDecision
);

// ═══════════════════════════════════════════════════════════════════════════
//  SHORTLIST / BALLOT ROUTES  /shortlist
// ═══════════════════════════════════════════════════════════════════════════

/**
 * GET /shortlist?cycle=<id> — public ballot list
 */
router.get('/shortlist', getShortlist);

/**
 * POST /shortlist — add approved proposal to ballot
 */
router.post(
  '/shortlist',
  ...officialOrAdmin,
  validate(addToShortlistSchema),
  addToShortlist
);

/**
 * PATCH /shortlist/reorder — reorder ballot items
 */
router.patch(
  '/shortlist/reorder',
  ...officialOrAdmin,
  validate(reorderShortlistSchema),
  reorderShortlist
);

/**
 * DELETE /shortlist/:proposalId — remove from ballot
 */
router.delete(
  '/shortlist/:proposalId',
  ...officialOrAdmin,
  removeFromShortlist
);

export default router;
