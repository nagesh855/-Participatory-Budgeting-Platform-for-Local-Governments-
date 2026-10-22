import { proposalService } from '../services/proposal.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ProgressUpdate, Proposal, Shortlist } from '../models/index.js';

// ─── CREATE ──────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals:
 *   post:
 *     summary: Create a proposal (draft or submit immediately)
 *     tags: [Proposals]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateProposal'
 *     responses:
 *       201:
 *         description: Proposal created
 *       400:
 *         description: Validation error / cycle not open / cost out of bounds
 *       403:
 *         description: Not a verified resident
 */
export const createProposal = asyncHandler(async (req, res) => {
  const proposal = await proposalService.createProposal(req.body, req.user);
  res.status(201).json(new ApiResponse(201, 'Proposal created successfully.', proposal));
});

// ─── LIST ─────────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals:
 *   get:
 *     summary: List proposals (public; authenticated users see more)
 *     tags: [Proposals]
 *     parameters:
 *       - in: query
 *         name: cycle
 *         schema: { type: string }
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *       - in: query
 *         name: area
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Full-text search on title, description, tags
 *       - in: query
 *         name: minCost
 *         schema: { type: number }
 *       - in: query
 *         name: maxCost
 *         schema: { type: number }
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: ['-createdAt', 'estimatedCost', '-estimatedCost', '-supportersCount']
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Paginated list of proposals
 */
export const listProposals = asyncHandler(async (req, res) => {
  const currentUser = req.user || null;
  const { data, meta } = await proposalService.listProposals(req.query, currentUser);
  res.json(new ApiResponse(200, 'Proposals retrieved successfully.', data, meta));
});

// ─── MY PROPOSALS ─────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals/mine:
 *   get:
 *     summary: Get the authenticated user's own proposals
 *     tags: [Proposals]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Paginated list of own proposals
 */
export const getMyProposals = asyncHandler(async (req, res) => {
  const { data, meta } = await proposalService.getMyProposals(req.user._id, req.query);
  res.json(new ApiResponse(200, 'Your proposals retrieved successfully.', data, meta));
});

export const getProposalProgress = asyncHandler(async (req, res) => {
  const proposal = await Proposal.findById(req.params.id).select('status').lean();
  if (!proposal) return res.status(404).json({ success: false, message: 'Proposal not found.' });
  const limit = Math.min(5, Math.max(1, Number.parseInt(req.query.limit, 10) || 1));
  const updates = await ProgressUpdate.find({ proposal: req.params.id })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('author', 'name')
    .populate('milestone', 'title status')
    .lean();
  return new ApiResponse(200, updates, 'Project progress updates retrieved.').send(res);
});

export const getMySupportedProposals = asyncHandler(async (req, res) => {
  const supported = await Shortlist.find({ addedBy: req.user._id, ballotVisible: false })
    .sort({ createdAt: -1 })
    .limit(20)
    .populate({ path: 'proposal', select: 'title status estimatedCost cycle' })
    .lean();
  return new ApiResponse(200, supported.filter((entry) => entry.proposal), 'Supported proposals retrieved.').send(res);
});

// ─── STATS ────────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals/stats/by-category:
 *   get:
 *     summary: Proposal counts and cost totals grouped by category (for a cycle)
 *     tags: [Proposals]
 *     parameters:
 *       - in: query
 *         name: cycle
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Aggregated stats per category
 */
export const getStatsByCategory = asyncHandler(async (req, res) => {
  const stats = await proposalService.getStatsByCategory(req.query.cycle);
  res.json(new ApiResponse(200, 'Proposal stats retrieved.', stats));
});

// ─── GET ONE ─────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals/{id}:
 *   get:
 *     summary: Get a single proposal with full detail
 *     tags: [Proposals]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Proposal detail
 *       403:
 *         description: Draft not publicly visible
 *       404:
 *         description: Not found
 */
export const getProposal = asyncHandler(async (req, res) => {
  const currentUser = req.user || null;
  const proposal = await proposalService.getProposalById(req.params.id, currentUser);
  res.json(new ApiResponse(200, 'Proposal retrieved.', proposal));
});

// ─── UPDATE ───────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals/{id}:
 *   patch:
 *     summary: Update a proposal (owner; draft/changes_requested only)
 *     tags: [Proposals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProposal'
 *     responses:
 *       200:
 *         description: Proposal updated
 *       400:
 *         description: Not in editable state
 *       403:
 *         description: Not the owner
 */
export const updateProposal = asyncHandler(async (req, res) => {
  const proposal = await proposalService.updateProposal(req.params.id, req.body, req.user);
  res.json(new ApiResponse(200, 'Proposal updated successfully.', proposal));
});

// ─── SUBMIT ───────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals/{id}/submit:
 *   post:
 *     summary: Submit a draft proposal for review
 *     tags: [Proposals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Proposal submitted
 *       400:
 *         description: Not a draft / cycle not open / cost bounds violated
 */
export const submitProposal = asyncHandler(async (req, res) => {
  const proposal = await proposalService.submitProposal(req.params.id, req.user);
  res.json(new ApiResponse(200, 'Proposal submitted for official review.', proposal));
});

// ─── DELETE ───────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals/{id}:
 *   delete:
 *     summary: Delete a proposal (owner or admin)
 *     tags: [Proposals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Deleted (hard or soft)
 *       403:
 *         description: Not owner/admin or not in editable state
 */
export const deleteProposal = asyncHandler(async (req, res) => {
  const result = await proposalService.deleteProposal(req.params.id, req.user);
  const message = result.softDeleted
    ? 'Proposal retracted (soft-deleted: had existing comments).'
    : 'Proposal deleted permanently.';
  res.json(new ApiResponse(200, message, result));
});

// ─── ATTACHMENTS ──────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals/{id}/attachments:
 *   post:
 *     summary: Upload attachments to a proposal (max 5 files; up to 10 MB each)
 *     tags: [Proposals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       200:
 *         description: Attachments added
 *       400:
 *         description: File count/type/size violation
 */
export const addAttachments = asyncHandler(async (req, res) => {
  const proposal = await proposalService.addAttachments(req.params.id, req.files, req.user);
  res.json(new ApiResponse(200, 'Attachments uploaded successfully.', proposal));
});

/**
 * @swagger
 * /proposals/{id}/attachments/{fileId}:
 *   delete:
 *     summary: Remove an attachment from a proposal
 *     tags: [Proposals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *       - in: path
 *         name: fileId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Attachment removed
 *       404:
 *         description: Attachment not found
 */
export const removeAttachment = asyncHandler(async (req, res) => {
  const proposal = await proposalService.removeAttachment(
    req.params.id,
    req.params.fileId,
    req.user
  );
  res.json(new ApiResponse(200, 'Attachment removed successfully.', proposal));
});

// ─── SUPPORT ──────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /proposals/{id}/support:
 *   post:
 *     summary: Add pre-vote support signal (one per user)
 *     tags: [Proposals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Support recorded
 *       409:
 *         description: Already supported
 */
export const addSupport = asyncHandler(async (req, res) => {
  const result = await proposalService.addSupport(req.params.id, req.user._id);
  res.json(new ApiResponse(200, 'Support recorded.', result));
});

/**
 * @swagger
 * /proposals/{id}/support:
 *   delete:
 *     summary: Withdraw support from a proposal
 *     tags: [Proposals]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Support withdrawn
 *       404:
 *         description: Support record not found
 */
export const removeSupport = asyncHandler(async (req, res) => {
  const result = await proposalService.removeSupport(req.params.id, req.user._id);
  res.json(new ApiResponse(200, 'Support withdrawn.', result));
});
