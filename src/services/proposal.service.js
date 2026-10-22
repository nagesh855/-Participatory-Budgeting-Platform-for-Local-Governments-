import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import {
  Proposal,
  BudgetCycle,
  Category,
  SystemSetting,
  Notification,
  AuditLog,
  User
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildQuery, formatPaginationMeta } from '../utils/pagination.js';
import { getIO } from '../sockets/index.js';

// ─── Constants ──────────────────────────────────────────────────────────────

/** Statuses that allow owner edits */
const EDITABLE_STATUSES = ['draft', 'changes_requested'];

/** Attachment constraints */
const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per file
const ALLOWED_ATTACHMENT_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg',
  'image/gif',
  'video/mp4',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Read `max_proposals_per_user` from SystemSettings (default: 3).
 * @returns {Promise<number>}
 */
async function getMaxProposalsPerUser() {
  const setting = await SystemSetting.findOne({ key: 'max_proposals_per_user' }).lean();
  return setting ? Number(setting.value) : 3;
}

/**
 * Validate that a budget cycle exists and is in proposal_open status.
 * Also returns the voting cost bounds for validation.
 * @param {string} cycleId
 * @returns {Promise<import('../models/BudgetCycle.model.js').BudgetCycle>}
 */
async function assertCycleOpen(cycleId) {
  const cycle = await BudgetCycle.findById(cycleId);
  if (!cycle) throw ApiError.notFound('Budget cycle not found.');
  if (cycle.status !== 'proposal_open') {
    throw ApiError.badRequest(
      `Proposals can only be submitted while the cycle status is 'proposal_open'. Current status: '${cycle.status}'.`
    );
  }
  return cycle;
}

/**
 * Validate estimatedCost against the cycle's configured cost bounds.
 */
function assertCostWithinBounds(estimatedCost, cycle) {
  const { minCostPerProposal = 0, maxCostPerProposal = Infinity } = cycle.votingConfig || {};
  if (estimatedCost < minCostPerProposal) {
    throw ApiError.badRequest(
      `Estimated cost (${estimatedCost}) is below the cycle's minimum of ${minCostPerProposal}.`
    );
  }
  if (estimatedCost > maxCostPerProposal) {
    throw ApiError.badRequest(
      `Estimated cost (${estimatedCost}) exceeds the cycle's maximum of ${maxCostPerProposal}.`
    );
  }
}

/**
 * Notify all officials when a proposal is submitted.
 * Also emits a Socket.IO event to the 'officials' room.
 */
async function notifyOfficialsOnSubmit(proposal, author) {
  const officials = await User.find({ role: { $in: ['official', 'admin'] } })
    .select('_id')
    .lean();

  if (!officials.length) return;

  const notificationDocs = officials.map(o => ({
    user: o._id,
    type: 'new_proposal_submitted',
    title: 'New Proposal Submitted for Review',
    message: `A new proposal "${proposal.title}" has been submitted by ${author.name} and requires official review.`,
    link: `/proposals/${proposal._id}`,
    meta: { proposalId: proposal._id, cycleId: proposal.cycle }
  }));

  await Notification.insertMany(notificationDocs, { ordered: false });

  // Real-time push to officials room
  try {
    const io = getIO();
    io.to('officials').emit('proposal:submitted', {
      proposalId: proposal._id,
      title: proposal.title,
      authorName: author.name,
      cycleId: proposal.cycle
    });
  } catch {
    // Socket.IO may not be connected in test environments; swallow gracefully
  }
}

// ─── Service Class ────────────────────────────────────────────────────────────

class ProposalService {
  // ── CREATE ──────────────────────────────────────────────────────────────────

  /**
   * Create a proposal as draft or immediately submit it.
   * @param {object} payload - Validated request body
   * @param {object} author - Authenticated user (must be verified resident)
   */
  async createProposal(payload, author) {
    const { cycle: cycleId, estimatedCost, submitNow = false } = payload;

    // --- Rule: Only verified residents ---
    if (!author.isResidencyVerified) {
      throw ApiError.forbidden(
        'Only verified residents may create proposals. Please complete residency verification first.'
      );
    }

    // --- Rule: Cycle must be open (for direct submits) ---
    let cycle;
    if (submitNow) {
      cycle = await assertCycleOpen(cycleId);
      assertCostWithinBounds(estimatedCost, cycle);
    } else {
      // Draft: cycle must at least exist
      cycle = await BudgetCycle.findById(cycleId);
      if (!cycle) throw ApiError.notFound('Budget cycle not found.');
    }

    // --- Rule: Max proposals per user per cycle ---
    const maxPerUser = await getMaxProposalsPerUser();
    const userProposalCount = await Proposal.countDocuments({
      author: author._id,
      cycle: cycleId,
      status: { $ne: 'draft' } // only count non-draft submissions
    });
    if (submitNow && userProposalCount >= maxPerUser) {
      throw ApiError.badRequest(
        `You have reached the maximum of ${maxPerUser} submitted proposals for this budget cycle.`
      );
    }

    // --- Rule: Category must exist and be active ---
    const category = await Category.findById(payload.category);
    if (!category || !category.isActive) {
      throw ApiError.badRequest('Selected category does not exist or is inactive.');
    }

    const initialStatus = submitNow ? 'submitted' : 'draft';

    const proposal = await Proposal.create({
      ...payload,
      author: author._id,
      status: initialStatus,
      history: [
        {
          status: initialStatus,
          by: author._id,
          at: new Date(),
          note: submitNow ? 'Initial submission.' : 'Saved as draft.'
        }
      ]
    });

    if (submitNow) {
      await notifyOfficialsOnSubmit(proposal, author);
    }

    return proposal.populate([
      { path: 'author', select: 'name email role' },
      { path: 'category', select: 'name slug icon' },
      { path: 'cycle', select: 'title fiscalYear status' }
    ]);
  }

  // ── LIST ─────────────────────────────────────────────────────────────────────

  /**
   * List proposals with full filter, search, and sort support.
   * Public: only non-draft proposals (unless authenticated owner).
   * @param {object} queryParams - req.query
   * @param {object|null} currentUser
   */
  async listProposals(queryParams, currentUser) {
    const { page, limit, skip, sort } = buildQuery(queryParams, {
      allowedSortFields: ['createdAt', 'estimatedCost', 'supportersCount', 'commentsCount'],
      defaultSort: '-createdAt'
    });

    const filter = {};

    // Visibility: non-authenticated or citizens see only non-draft
    const isPrivileged = currentUser && ['official', 'admin'].includes(currentUser.role);
    if (!isPrivileged) {
      filter.status = { $ne: 'draft' };
    }

    if (queryParams.cycle) filter.cycle = queryParams.cycle;
    if (queryParams.category) filter.category = queryParams.category;
    if (queryParams.area) filter['location.area'] = queryParams.area;
    if (queryParams.status) filter.status = queryParams.status;
    if (queryParams.author) filter.author = queryParams.author;

    // Cost range filters
    if (queryParams.minCost || queryParams.maxCost) {
      filter.estimatedCost = {};
      if (queryParams.minCost) filter.estimatedCost.$gte = Number(queryParams.minCost);
      if (queryParams.maxCost) filter.estimatedCost.$lte = Number(queryParams.maxCost);
    }

    // Full-text search via MongoDB text index
    if (queryParams.search) {
      filter.$text = { $search: queryParams.search };
    }

    const [total, data] = await Promise.all([
      Proposal.countDocuments(filter),
      Proposal.find(filter)
        .sort(queryParams.search ? { score: { $meta: 'textScore' }, ...sort } : sort)
        .skip(skip)
        .limit(limit)
        .populate('author', 'name role')
        .populate('category', 'name slug icon')
        .populate('cycle', 'title fiscalYear status')
        .lean()
    ]);

    return { data, meta: formatPaginationMeta(total, page, limit) };
  }

  // ── GET ONE ──────────────────────────────────────────────────────────────────

  /**
   * Get a single proposal with full detail.
   * Drafts are visible only to their author, officials, and admins.
   */
  async getProposalById(proposalId, currentUser) {
    const proposal = await Proposal.findById(proposalId)
      .populate('author', 'name email role ageGroup gender isResidencyVerified')
      .populate('category', 'name slug icon description')
      .populate('cycle', 'title fiscalYear status votingMethod votingConfig areas')
      .populate('history.by', 'name role');

    if (!proposal) throw ApiError.notFound('Proposal not found.');

    // Draft visibility guard
    if (proposal.status === 'draft') {
      const isOwner = currentUser && proposal.author._id.toString() === currentUser._id.toString();
      const isPrivileged = currentUser && ['official', 'admin'].includes(currentUser.role);
      if (!isOwner && !isPrivileged) {
        throw ApiError.forbidden('This proposal is not publicly visible yet.');
      }
    }

    return proposal;
  }

  // ── MY PROPOSALS ─────────────────────────────────────────────────────────────

  /**
   * Return the current user's own proposals across all cycles.
   */
  async getMyProposals(userId, queryParams) {
    const { page, limit, skip, sort } = buildQuery(queryParams, {
      allowedSortFields: ['createdAt', 'estimatedCost', 'status'],
      defaultSort: '-createdAt'
    });

    const filter = { author: userId };
    if (queryParams.status) filter.status = queryParams.status;
    if (queryParams.cycle) filter.cycle = queryParams.cycle;

    const [total, data] = await Promise.all([
      Proposal.countDocuments(filter),
      Proposal.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('category', 'name slug icon')
        .populate('cycle', 'title fiscalYear status')
        .lean()
    ]);

    return { data, meta: formatPaginationMeta(total, page, limit) };
  }

  // ── UPDATE ───────────────────────────────────────────────────────────────────

  /**
   * Update a proposal.
   * Only allowed while status is draft or changes_requested.
   * Each save records a history entry.
   */
  async updateProposal(proposalId, updates, currentUser) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    // Ownership check
    if (proposal.author.toString() !== currentUser._id.toString()) {
      throw ApiError.forbidden('Only the proposal author may edit this proposal.');
    }

    // Editable status guard
    if (!EDITABLE_STATUSES.includes(proposal.status)) {
      throw ApiError.badRequest(
        `Proposals can only be edited in 'draft' or 'changes_requested' state. Current state: '${proposal.status}'.`
      );
    }

    // Validate category if being changed
    if (updates.category) {
      const cat = await Category.findById(updates.category);
      if (!cat || !cat.isActive) {
        throw ApiError.badRequest('Selected category does not exist or is inactive.');
      }
    }

    // Capture snapshot before mutation
    const snapshot = {
      title: proposal.title,
      description: proposal.description,
      estimatedCost: proposal.estimatedCost,
      category: proposal.category,
      location: proposal.location,
      tags: proposal.tags
    };

    Object.assign(proposal, updates);

    // Append to change history
    proposal.history.push({
      status: proposal.status,
      by: currentUser._id,
      at: new Date(),
      note: `Fields updated: ${Object.keys(updates).join(', ')}.`
    });

    await proposal.save();

    await AuditLog.create({
      actor: currentUser._id,
      action: 'PROPOSAL_UPDATED',
      entity: 'Proposal',
      entityId: proposal._id,
      before: snapshot,
      after: updates
    });

    return proposal.populate([
      { path: 'author', select: 'name email role' },
      { path: 'category', select: 'name slug icon' }
    ]);
  }

  // ── SUBMIT (draft → submitted) ────────────────────────────────────────────────

  /**
   * Transition a proposal from draft to submitted.
   * Re-validates all business rules at submission time.
   */
  async submitProposal(proposalId, currentUser) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    if (proposal.author.toString() !== currentUser._id.toString()) {
      throw ApiError.forbidden('Only the proposal author may submit this proposal.');
    }

    if (proposal.status !== 'draft') {
      throw ApiError.badRequest(
        `Only draft proposals can be submitted. Current status: '${proposal.status}'.`
      );
    }

    // Re-validate against the cycle
    const cycle = await assertCycleOpen(proposal.cycle);
    assertCostWithinBounds(proposal.estimatedCost, cycle);

    // Max proposals per user check
    const maxPerUser = await getMaxProposalsPerUser();
    const submittedCount = await Proposal.countDocuments({
      author: currentUser._id,
      cycle: proposal.cycle,
      status: { $ne: 'draft' }
    });
    if (submittedCount >= maxPerUser) {
      throw ApiError.badRequest(
        `You have reached the maximum of ${maxPerUser} submitted proposals for this budget cycle.`
      );
    }

    proposal.status = 'submitted';
    proposal.history.push({
      status: 'submitted',
      by: currentUser._id,
      at: new Date(),
      note: 'Submitted for official review.'
    });

    await proposal.save();
    await notifyOfficialsOnSubmit(proposal, currentUser);

    return proposal;
  }

  // ── DELETE ───────────────────────────────────────────────────────────────────

  /**
   * Delete a proposal.
   * - Owners can delete only draft/changes_requested proposals.
   * - Admins can delete any proposal.
   * - Soft-deletes (status=rejected) if proposal has comments; hard-deletes otherwise.
   */
  async deleteProposal(proposalId, currentUser) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    const isOwner = proposal.author.toString() === currentUser._id.toString();
    const isAdmin = currentUser.role === 'admin';

    if (!isOwner && !isAdmin) {
      throw ApiError.forbidden('Only the proposal author or an admin may delete this proposal.');
    }

    if (isOwner && !isAdmin && !EDITABLE_STATUSES.includes(proposal.status)) {
      throw ApiError.badRequest(
        `You may only delete proposals in 'draft' or 'changes_requested' state.`
      );
    }

    // Soft delete if it has accumulated comments
    if (proposal.commentsCount > 0) {
      proposal.status = 'rejected';
      proposal.history.push({
        status: 'rejected',
        by: currentUser._id,
        at: new Date(),
        note: 'Soft-deleted: proposal retracted by author/admin (had community comments).'
      });
      await proposal.save();

      await AuditLog.create({
        actor: currentUser._id,
        action: 'PROPOSAL_SOFT_DELETED',
        entity: 'Proposal',
        entityId: proposal._id,
        after: { status: 'rejected' }
      });

      return { deleted: false, softDeleted: true };
    }

    // Hard delete
    await proposal.deleteOne();

    await AuditLog.create({
      actor: currentUser._id,
      action: 'PROPOSAL_HARD_DELETED',
      entity: 'Proposal',
      entityId: proposalId
    });

    return { deleted: true, softDeleted: false };
  }

  // ── ATTACHMENTS ───────────────────────────────────────────────────────────────

  /**
   * Add uploaded files as attachments to a proposal (max 5 total).
   * @param {string} proposalId
   * @param {Express.Multer.File[]} files
   * @param {object} currentUser
   */
  async addAttachments(proposalId, files, currentUser) {
    if (!files || files.length === 0) {
      throw ApiError.badRequest('No files provided.');
    }

    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    // Ownership / admin guard
    const isOwner = proposal.author.toString() === currentUser._id.toString();
    const isAdmin = currentUser.role === 'admin';
    if (!isOwner && !isAdmin) {
      throw ApiError.forbidden('Only the proposal author or admin may add attachments.');
    }

    if (!EDITABLE_STATUSES.includes(proposal.status)) {
      throw ApiError.badRequest('Attachments can only be added while the proposal is editable.');
    }

    // File type & size validation (Multer already handles size via limits; double-check type)
    for (const file of files) {
      if (!ALLOWED_ATTACHMENT_TYPES.includes(file.mimetype)) {
        // Clean up disk
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
        throw ApiError.badRequest(
          `File type '${file.mimetype}' is not allowed for proposal attachments.`
        );
      }
      if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
        throw ApiError.badRequest(
          `File '${file.originalname}' exceeds the 10 MB size limit.`
        );
      }
    }

    const remaining = MAX_ATTACHMENTS - proposal.attachments.length;
    if (files.length > remaining) {
      // Clean up all uploaded files
      files.forEach(f => { if (fs.existsSync(f.path)) fs.unlinkSync(f.path); });
      throw ApiError.badRequest(
        `Cannot add ${files.length} file(s). Proposal already has ${proposal.attachments.length} attachment(s); maximum is ${MAX_ATTACHMENTS}.`
      );
    }

    const newAttachments = files.map(f => ({
      _id: new mongoose.Types.ObjectId(),
      url: f.filename,
      name: f.originalname,
      type: f.mimetype,
      size: f.size
    }));

    proposal.attachments.push(...newAttachments);
    proposal.history.push({
      status: proposal.status,
      by: currentUser._id,
      at: new Date(),
      note: `Added ${files.length} attachment(s): ${files.map(f => f.originalname).join(', ')}.`
    });

    await proposal.save();
    return proposal;
  }

  /**
   * Remove a specific attachment from a proposal.
   * @param {string} proposalId
   * @param {string} fileId  - attachment._id
   * @param {object} currentUser
   */
  async removeAttachment(proposalId, fileId, currentUser) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    const isOwner = proposal.author.toString() === currentUser._id.toString();
    const isAdmin = currentUser.role === 'admin';
    if (!isOwner && !isAdmin) {
      throw ApiError.forbidden('Only the proposal author or admin may remove attachments.');
    }

    if (!EDITABLE_STATUSES.includes(proposal.status)) {
      throw ApiError.badRequest('Attachments can only be removed while the proposal is editable.');
    }

    const attachmentIndex = proposal.attachments.findIndex(
      a => a._id && a._id.toString() === fileId
    );
    if (attachmentIndex === -1) {
      throw ApiError.notFound('Attachment not found on this proposal.');
    }

    const [removed] = proposal.attachments.splice(attachmentIndex, 1);

    // Attempt disk cleanup (non-blocking)
    const filePath = path.resolve('uploads', 'proposals', removed.url);
    if (fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch { /* ignore */ }
    }

    proposal.history.push({
      status: proposal.status,
      by: currentUser._id,
      at: new Date(),
      note: `Removed attachment: ${removed.name}.`
    });

    await proposal.save();
    return proposal;
  }

  // ── SUPPORT (pre-vote signal) ─────────────────────────────────────────────────

  /**
   * Toggle support for a proposal (one per user).
   * Uses atomic $inc to update the supportersCount.
   */
  async addSupport(proposalId, userId) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    if (['draft', 'rejected', 'not_funded'].includes(proposal.status)) {
      throw ApiError.badRequest('Cannot support a proposal in its current status.');
    }

    // Check for existing support using the Shortlist model (re-used for support tracking)
    const { Shortlist } = await import('../models/index.js');
    const existing = await Shortlist.findOne({
      proposal: proposalId,
      addedBy: userId,
      cycle: proposal.cycle
    });

    if (existing) {
      throw ApiError.conflict('You have already supported this proposal.');
    }

    // Record support signal
    await Shortlist.create({
      proposal: proposalId,
      addedBy: userId,
      cycle: proposal.cycle,
      order: 0,
      ballotVisible: false // support ≠ shortlist; flag as non-ballot
    });

    // Atomic increment
    await Proposal.findByIdAndUpdate(proposalId, { $inc: { supportersCount: 1 } });
    proposal.supportersCount += 1;

    return { proposalId, supportersCount: proposal.supportersCount };
  }

  /**
   * Withdraw support for a proposal.
   */
  async removeSupport(proposalId, userId) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    const { Shortlist } = await import('../models/index.js');
    const record = await Shortlist.findOneAndDelete({
      proposal: proposalId,
      addedBy: userId,
      cycle: proposal.cycle,
      ballotVisible: false
    });

    if (!record) {
      throw ApiError.notFound('You have not supported this proposal.');
    }

    await Proposal.findByIdAndUpdate(proposalId, {
      $inc: { supportersCount: -1 }
    });

    return { proposalId, supportersCount: Math.max(0, proposal.supportersCount - 1) };
  }

  // ── STATS ─────────────────────────────────────────────────────────────────────

  /**
   * Proposal counts grouped by category for a given cycle.
   */
  async getStatsByCategory(cycleId) {
    if (!cycleId) {
      throw ApiError.badRequest('Query parameter `cycle` is required for category stats.');
    }

    const cycle = await BudgetCycle.findById(cycleId).lean();
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    const stats = await Proposal.aggregate([
      {
        $match: {
          cycle: new mongoose.Types.ObjectId(cycleId),
          status: { $ne: 'draft' }
        }
      },
      {
        $group: {
          _id: '$category',
          totalProposals: { $sum: 1 },
          totalEstimatedCost: { $sum: '$estimatedCost' },
          avgEstimatedCost: { $avg: '$estimatedCost' },
          totalSupport: { $sum: '$supportersCount' }
        }
      },
      {
        $lookup: {
          from: 'categories',
          localField: '_id',
          foreignField: '_id',
          as: 'category'
        }
      },
      { $unwind: { path: '$category', preserveNullAndEmpty: true } },
      {
        $project: {
          _id: 0,
          categoryId: '$_id',
          categoryName: '$category.name',
          categorySlug: '$category.slug',
          categoryIcon: '$category.icon',
          totalProposals: 1,
          totalEstimatedCost: 1,
          avgEstimatedCost: { $round: ['$avgEstimatedCost', 2] },
          totalSupport: 1
        }
      },
      { $sort: { totalProposals: -1 } }
    ]);

    return { cycleId, cycleName: cycle.title, stats };
  }
}

export const proposalService = new ProposalService();
