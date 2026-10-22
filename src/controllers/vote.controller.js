import { voteService } from '../services/vote.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// ═══════════════════════════════════════════════════════════════════════════
//  VOTING ENGINE CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @swagger
 * /votes/{cycleId}:
 *   post:
 *     summary: Cast a ballot for a budget cycle (verified residents only)
 *     tags: [Votes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               allocations:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [proposal, points]
 *                   properties:
 *                     proposal: { type: string }
 *                     points: { type: integer, minimum: 0 }
 *               rankings:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [proposal, rank]
 *                   properties:
 *                     proposal: { type: string }
 *                     rank: { type: integer, minimum: 1 }
 *     responses:
 *       201:
 *         description: Ballot successfully cast; receipt generated
 *       400:
 *         description: Validation error or voting window closed
 *       403:
 *         description: Not a verified resident
 *       409:
 *         description: Already voted
 */
export const castVote = asyncHandler(async (req, res) => {
  const result = await voteService.castVote(req.params.cycleId, req.body, req.user, req.get('Idempotency-Key'), req.get('X-Identity-Token'));
  return new ApiResponse(201, result, 'Ballot successfully cast.').send(res);
});

/**
 * @swagger
 * /votes/{cycleId}:
 *   put:
 *     summary: Update an existing ballot while voting is open (keeps audit log without exposing contents)
 *     tags: [Votes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               allocations: { type: array }
 *               rankings: { type: array }
 *     responses:
 *       200:
 *         description: Ballot successfully updated
 *       404:
 *         description: No active ballot found
 */
export const updateVote = asyncHandler(async (req, res) => {
  const result = await voteService.updateVote(req.params.cycleId, req.body, req.user, req.get('Idempotency-Key'), req.get('X-Identity-Token'));
  return new ApiResponse(200, result, 'Ballot successfully updated.').send(res);
});

/**
 * @swagger
 * /votes/{cycleId}:
 *   delete:
 *     summary: Withdraw a ballot while voting is open
 *     tags: [Votes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Ballot withdrawn
 *       404:
 *         description: No active ballot found
 */
export const withdrawVote = asyncHandler(async (req, res) => {
  const result = await voteService.withdrawVote(req.params.cycleId, req.user);
  return new ApiResponse(200, result, 'Ballot successfully withdrawn.').send(res);
});

/**
 * @swagger
 * /votes/{cycleId}/my-status:
 *   get:
 *     summary: Get voter's own ballot status and receipt
 *     tags: [Votes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Voting status retrieved
 */
export const getMyStatus = asyncHandler(async (req, res) => {
  const result = await voteService.getMyStatus(req.params.cycleId, req.user);
  return new ApiResponse(200, result, 'Voting status retrieved.').send(res);
});

/**
 * @swagger
 * /votes/{cycleId}/results:
 *   get:
 *     summary: Get voting results (weighted points sum or ranked-choice IRV rounds). Hidden until tallying phase.
 *     tags: [Votes]
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Voting results
 *       403:
 *         description: Results hidden while voting is active
 */
export const getResults = asyncHandler(async (req, res) => {
  const result = await voteService.getResults(req.params.cycleId, req.user);
  return new ApiResponse(200, result, 'Voting results retrieved.').send(res);
});

/**
 * @swagger
 * /votes/{cycleId}/finalize:
 *   post:
 *     summary: Finalize voting, transition cycle to tallying, compute final tally and snapshot to Report (official/admin)
 *     tags: [Votes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Voting finalized
 *       403:
 *         description: Forbidden
 */
export const finalizeVoting = asyncHandler(async (req, res) => {
  const result = await voteService.finalizeVoting(req.params.cycleId, req.user);
  return new ApiResponse(200, result, 'Voting finalized and tally snapshot recorded.').send(res);
});

/**
 * @swagger
 * /votes/{cycleId}/turnout:
 *   get:
 *     summary: Get public turnout count and percentage of eligible verified voters
 *     tags: [Votes]
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Turnout statistics
 */
export const getTurnout = asyncHandler(async (req, res) => {
  const result = await voteService.getTurnout(req.params.cycleId);
  return new ApiResponse(200, result, 'Turnout statistics retrieved.').send(res);
});

export const getMyAreaTurnout = asyncHandler(async (req, res) => {
  const result = await voteService.getAreaTurnout(req.params.cycleId, req.user);
  return new ApiResponse(200, result, 'Local area turnout retrieved.').send(res);
});

/**
 * @swagger
 * /votes/{cycleId}/verify-receipt:
 *   post:
 *     summary: Verify ballot inclusion using SHA-256 receipt hash without revealing ballot content or voter identity
 *     tags: [Votes]
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [receiptHash]
 *             properties:
 *               receiptHash: { type: string, length: 64 }
 *               secret: { type: string }
 *               timestamp: { type: string, format: date-time }
 *     responses:
 *       200:
 *         description: Verification result
 */
export const verifyReceipt = asyncHandler(async (req, res) => {
  const result = await voteService.verifyReceipt(req.params.cycleId, req.body);
  return new ApiResponse(200, result, 'Receipt verification completed.').send(res);
});
