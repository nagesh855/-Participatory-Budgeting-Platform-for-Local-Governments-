import { reviewService } from '../services/review.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// ═══════════════════════════════════════════════════════════════════════════
//  REVIEWS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @swagger
 * /reviews/queue:
 *   get:
 *     summary: List proposals in the review queue (official/admin)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [submitted, under_review]
 *       - in: query
 *         name: cycle
 *         schema: { type: string }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *       - in: query
 *         name: assignedTo
 *         schema: { type: string }
 *         description: Reviewer user ObjectId
 *       - in: query
 *         name: minAgeDays
 *         schema: { type: integer }
 *         description: Minimum age in days since submission
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Paginated review queue
 */
export const getReviewQueue = asyncHandler(async (req, res) => {
  const { data, meta } = await reviewService.getReviewQueue(req.query);
  res.json(new ApiResponse(200, 'Review queue retrieved.', data, meta));
});

/**
 * @swagger
 * /reviews/{proposalId}/assign:
 *   post:
 *     summary: Assign reviewers to a proposal (official/admin)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: proposalId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reviewerIds]
 *             properties:
 *               reviewerIds:
 *                 type: array
 *                 items: { type: string }
 *     responses:
 *       200:
 *         description: Reviewers assigned, proposal set to under_review
 */
export const assignReviewers = asyncHandler(async (req, res) => {
  const review = await reviewService.assignReviewers(
    req.params.proposalId,
    req.body.reviewerIds,
    req.user
  );
  res.json(new ApiResponse(200, 'Reviewers assigned successfully.', review));
});

/**
 * @swagger
 * /reviews/{proposalId}/feasibility:
 *   post:
 *     summary: Submit a feasibility assessment (official/admin)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: proposalId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [score]
 *             properties:
 *               score: { type: number, minimum: 0, maximum: 100 }
 *               technical: { type: string }
 *               legal: { type: string }
 *               costNotes: { type: string }
 *     responses:
 *       200:
 *         description: Feasibility assessment recorded
 */
export const submitFeasibility = asyncHandler(async (req, res) => {
  const review = await reviewService.submitFeasibility(
    req.params.proposalId,
    req.body,
    req.user
  );
  res.json(new ApiResponse(200, 'Feasibility assessment submitted.', review));
});

/**
 * @swagger
 * /reviews/{proposalId}/decision:
 *   patch:
 *     summary: Render a review decision (approved|rejected|changes_requested)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: proposalId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [decision, note]
 *             properties:
 *               decision:
 *                 type: string
 *                 enum: [approved, rejected, changes_requested]
 *               note:
 *                 type: string
 *                 minLength: 10
 *     responses:
 *       200:
 *         description: Decision rendered
 *       403:
 *         description: Cannot decide on own proposal
 */
export const renderDecision = asyncHandler(async (req, res) => {
  const review = await reviewService.renderDecision(
    req.params.proposalId,
    req.body.decision,
    req.body.note,
    req.user,
    { ip: req.ip, userAgent: req.headers['user-agent'] }
  );
  res.json(new ApiResponse(200, `Proposal ${req.body.decision}.`, review));
});

/**
 * @swagger
 * /reviews/bulk-decision:
 *   post:
 *     summary: Bulk approve/reject/change-request on multiple proposals
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [proposalIds, decision, note]
 *             properties:
 *               proposalIds:
 *                 type: array
 *                 items: { type: string }
 *               decision:
 *                 type: string
 *                 enum: [approved, rejected, changes_requested]
 *               note: { type: string }
 *     responses:
 *       200:
 *         description: Bulk results (succeeded / failed)
 */
export const bulkDecision = asyncHandler(async (req, res) => {
  const results = await reviewService.bulkDecision(
    req.body.proposalIds,
    req.body.decision,
    req.body.note,
    req.user,
    { ip: req.ip, userAgent: req.headers['user-agent'] }
  );
  res.json(new ApiResponse(200, 'Bulk decision processed.', results));
});

/**
 * @swagger
 * /reviews/{proposalId}:
 *   get:
 *     summary: Get full review history for a proposal (official/admin)
 *     tags: [Reviews]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: proposalId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Review record with assignment, feasibility, decision, and proposal history
 */
export const getReviewHistory = asyncHandler(async (req, res) => {
  const review = await reviewService.getReviewHistory(req.params.proposalId);
  res.json(new ApiResponse(200, 'Review history retrieved.', review));
});

// ═══════════════════════════════════════════════════════════════════════════
//  SHORTLIST / BALLOT
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @swagger
 * /shortlist:
 *   get:
 *     summary: Get the public ballot / shortlist for a cycle
 *     tags: [Shortlist]
 *     parameters:
 *       - in: query
 *         name: cycle
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Ordered ballot list
 */
export const getShortlist = asyncHandler(async (req, res) => {
  const result = await reviewService.getShortlist(req.query.cycle);
  res.json(new ApiResponse(200, 'Ballot retrieved.', result));
});

/**
 * @swagger
 * /shortlist:
 *   post:
 *     summary: Add an approved proposal to the ballot (official/admin)
 *     tags: [Shortlist]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [proposalId, cycleId]
 *             properties:
 *               proposalId: { type: string }
 *               cycleId: { type: string }
 *               order: { type: integer }
 *     responses:
 *       201:
 *         description: Proposal added to ballot
 *       400:
 *         description: Not approved / cycle locked
 */
export const addToShortlist = asyncHandler(async (req, res) => {
  const entry = await reviewService.addToShortlist(
    req.body.proposalId,
    req.body.cycleId,
    req.body.order,
    req.user
  );
  res.status(201).json(new ApiResponse(201, 'Proposal added to ballot.', entry));
});

/**
 * @swagger
 * /shortlist/{proposalId}:
 *   delete:
 *     summary: Remove a proposal from the ballot (official/admin)
 *     tags: [Shortlist]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: proposalId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Removed from ballot
 */
export const removeFromShortlist = asyncHandler(async (req, res) => {
  const result = await reviewService.removeFromShortlist(req.params.proposalId, req.user);
  res.json(new ApiResponse(200, 'Proposal removed from ballot.', result));
});

/**
 * @swagger
 * /shortlist/reorder:
 *   patch:
 *     summary: Reorder shortlisted proposals on the ballot (official/admin)
 *     tags: [Shortlist]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [cycleId, items]
 *             properties:
 *               cycleId: { type: string }
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [proposalId, order]
 *                   properties:
 *                     proposalId: { type: string }
 *                     order: { type: integer }
 *     responses:
 *       200:
 *         description: Ballot reordered
 */
export const reorderShortlist = asyncHandler(async (req, res) => {
  const result = await reviewService.reorderShortlist(
    req.body.cycleId,
    req.body.items,
    req.user
  );
  res.json(new ApiResponse(200, 'Ballot reordered successfully.', result));
});
