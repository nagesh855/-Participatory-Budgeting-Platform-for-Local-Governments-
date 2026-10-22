import { Router } from 'express';
import {
  castVote,
  updateVote,
  withdrawVote,
  getMyStatus,
  getResults,
  finalizeVoting,
  getTurnout,
  getMyAreaTurnout,
  verifyReceipt
} from '../controllers/vote.controller.js';
import {
  authenticate,
  authorize,
  requireVerifiedResident
} from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  castVoteSchema,
  updateVoteSchema,
  verifyReceiptSchema
} from '../validators/vote.validators.js';

const router = Router();

/**
 * Opportunistic auth middleware: attach req.user if token present,
 * but do not block unauthenticated users.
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
//  SPECIFIC ACTION SUB-ROUTES (must be defined before /:cycleId)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * GET /votes/:cycleId/turnout — public turnout count and percentage
 */
router.get('/:cycleId/turnout', getTurnout);
router.get('/votes/:cycleId/turnout', getTurnout);
router.get('/:cycleId/area-turnout', authenticate, authorize('citizen'), getMyAreaTurnout);

/**
 * POST /votes/:cycleId/verify-receipt — check receipt hash inclusion
 */
router.post(
  '/:cycleId/verify-receipt',
  validate(verifyReceiptSchema),
  verifyReceipt
);
router.post(
  '/votes/:cycleId/verify-receipt',
  validate(verifyReceiptSchema),
  verifyReceipt
);

/**
 * GET /votes/:cycleId/my-status — voter's own ballot and receipt
 */
router.get(
  '/:cycleId/my-status',
  authenticate,
  getMyStatus
);
router.get(
  '/votes/:cycleId/my-status',
  authenticate,
  getMyStatus
);

/**
 * GET /votes/:cycleId/results — voting results (hidden until tallying, unless official/admin)
 */
router.get(
  '/:cycleId/results',
  opportunisticAuth,
  getResults
);
router.get(
  '/votes/:cycleId/results',
  opportunisticAuth,
  getResults
);

/**
 * POST /votes/:cycleId/finalize — official/admin: lock voting, compute final tally, snapshot report
 */
router.post(
  '/:cycleId/finalize',
  ...officialOrAdmin,
  finalizeVoting
);
router.post(
  '/votes/:cycleId/finalize',
  ...officialOrAdmin,
  finalizeVoting
);

// ═══════════════════════════════════════════════════════════════════════════
//  CORE BALLOT MUTATIONS (/votes/:cycleId)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * POST /votes/:cycleId — cast ballot (verified resident)
 * PUT /votes/:cycleId — update ballot while open (verified resident)
 * DELETE /votes/:cycleId — withdraw ballot while open (verified resident)
 */
router
  .route('/:cycleId')
  .post(
    authenticate,
    requireVerifiedResident,
    validate(castVoteSchema),
    castVote
  )
  .put(
    authenticate,
    requireVerifiedResident,
    validate(updateVoteSchema),
    updateVote
  )
  .delete(
    authenticate,
    requireVerifiedResident,
    withdrawVote
  );

router
  .route('/votes/:cycleId')
  .post(
    authenticate,
    requireVerifiedResident,
    validate(castVoteSchema),
    castVote
  )
  .put(
    authenticate,
    requireVerifiedResident,
    validate(updateVoteSchema),
    updateVote
  )
  .delete(
    authenticate,
    requireVerifiedResident,
    withdrawVote
  );

export default router;
