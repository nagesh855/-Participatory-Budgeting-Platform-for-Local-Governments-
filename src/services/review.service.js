import {
  Proposal,
  ProposalReview,
  BudgetCycle,
  Shortlist,
  Notification,
  AuditLog,
  User
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildQuery, formatPaginationMeta } from '../utils/pagination.js';
import { getIO } from '../sockets/index.js';

// ─── Constants ───────────────────────────────────────────────────────────────

/** Cycle statuses that block shortlist mutations */
const SHORTLIST_LOCKED_STATUSES = [
  'voting', 'tallying', 'funded', 'implementation', 'closed'
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Notify the proposal author of a review decision.
 */
async function notifyAuthorOfDecision(proposal, decision, note) {
  const typeMap = {
    approved: 'proposal_approved',
    rejected: 'proposal_rejected',
    changes_requested: 'proposal_changes_requested'
  };
  const titleMap = {
    approved: 'Proposal Approved!',
    rejected: 'Proposal Declined',
    changes_requested: 'Changes Requested on Your Proposal'
  };

  await Notification.create({
    user: proposal.author,
    type: typeMap[decision],
    title: titleMap[decision],
    message: `Your proposal "${proposal.title}" has been ${decision.replace('_', ' ')}. Reviewer note: ${note}`,
    link: `/proposals/${proposal._id}`,
    meta: { proposalId: proposal._id, decision }
  });

  // Real-time push
  try {
    const io = getIO();
    io.to(`user:${proposal.author.toString()}`).emit('review:decision', {
      proposalId: proposal._id,
      decision,
      note
    });
  } catch { /* gracefully ignore in test */ }
}

/**
 * Assert that the reviewer is not the proposal author.
 */
function assertNotAuthor(proposal, userId) {
  if (proposal.author.toString() === userId.toString()) {
    throw ApiError.forbidden(
      'Conflict of interest: you cannot review or decide on your own proposal.'
    );
  }
}

/**
 * Fetch or create the ProposalReview doc for a given proposal.
 */
async function getOrCreateReview(proposal) {
  let review = await ProposalReview.findOne({ proposal: proposal._id, cycle: proposal.cycle });
  if (!review) {
    review = await ProposalReview.create({
      proposal: proposal._id,
      cycle: proposal.cycle
    });
  }
  return review;
}

// ─── Service Class ───────────────────────────────────────────────────────────

class ReviewService {
  // ── REVIEW QUEUE ───────────────────────────────────────────────────────────

  /**
   * List proposals awaiting or under review, with filtering and pagination.
   */
  async getReviewQueue(queryParams) {
    const { page, limit, skip, sort } = buildQuery(queryParams, {
      allowedSortFields: ['createdAt', 'estimatedCost', 'supportersCount'],
      defaultSort: 'createdAt' // oldest first for fair queuing
    });

    // Base: proposals that are submitted or under_review
    const filter = {
      status: { $in: ['submitted', 'under_review'] }
    };

    // Optional filters
    if (queryParams.status && ['submitted', 'under_review'].includes(queryParams.status)) {
      filter.status = queryParams.status;
    }
    if (queryParams.cycle) filter.cycle = queryParams.cycle;
    if (queryParams.category) filter.category = queryParams.category;
    if (queryParams.area) filter['location.area'] = queryParams.area;

    // Age filter (days since submission)
    if (queryParams.minAgeDays) {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - Number(queryParams.minAgeDays));
      filter.createdAt = { ...(filter.createdAt || {}), $lte: cutoff };
    }

    // Assigned reviewer filter — join through ProposalReview
    let assignedProposalIds;
    if (queryParams.assignedTo) {
      const reviews = await ProposalReview.find({
        assignedReviewers: queryParams.assignedTo
      }).select('proposal').lean();
      assignedProposalIds = reviews.map(r => r.proposal);
      filter._id = { $in: assignedProposalIds };
    }

    const [total, data] = await Promise.all([
      Proposal.countDocuments(filter),
      Proposal.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('author', 'name email role')
        .populate('category', 'name slug icon')
        .populate('cycle', 'title fiscalYear status')
        .lean()
    ]);

    // Enrich each proposal with its review doc (if exists)
    const proposalIds = data.map(p => p._id);
    const reviews = await ProposalReview.find({ proposal: { $in: proposalIds } })
      .populate('assignedReviewers', 'name email role')
      .populate('decidedBy', 'name role')
      .lean();

    const reviewMap = {};
    for (const r of reviews) {
      reviewMap[r.proposal.toString()] = r;
    }

    const enrichedData = data.map(p => ({
      ...p,
      review: reviewMap[p._id.toString()] || null
    }));

    return { data: enrichedData, meta: formatPaginationMeta(total, page, limit) };
  }

  // ── ASSIGN REVIEWERS ───────────────────────────────────────────────────────

  /**
   * Assign one or more reviewers to a proposal and set status to under_review.
   */
  async assignReviewers(proposalId, reviewerIds, actorUser) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    if (!['submitted', 'under_review'].includes(proposal.status)) {
      throw ApiError.badRequest(
        `Can only assign reviewers to proposals in 'submitted' or 'under_review' status. Current: '${proposal.status}'.`
      );
    }

    // Validate reviewers exist and are officials/admins
    const reviewers = await User.find({
      _id: { $in: reviewerIds },
      role: { $in: ['official', 'admin'] },
      status: 'active'
    }).select('_id name email role').lean();

    if (reviewers.length !== reviewerIds.length) {
      throw ApiError.badRequest(
        'One or more reviewer IDs are invalid or do not belong to active official/admin users.'
      );
    }

    // Check no reviewer is the proposal author
    for (const r of reviewers) {
      if (r._id.toString() === proposal.author.toString()) {
        throw ApiError.forbidden(
          `Reviewer ${r.name} (${r._id}) is the proposal author and cannot be assigned.`
        );
      }
    }

    const review = await getOrCreateReview(proposal);
    review.assignedReviewers = reviewerIds;
    await review.save();

    // Transition proposal to under_review
    if (proposal.status === 'submitted') {
      proposal.status = 'under_review';
      proposal.history.push({
        status: 'under_review',
        by: actorUser._id,
        at: new Date(),
        note: `Assigned to reviewer(s): ${reviewers.map(r => r.name).join(', ')}.`
      });
      await proposal.save();
    }

    await AuditLog.create({
      actor: actorUser._id,
      action: 'REVIEW_ASSIGNED',
      entity: 'ProposalReview',
      entityId: review._id,
      after: { assignedReviewers: reviewerIds, proposalId: proposal._id }
    });

    return review.populate('assignedReviewers', 'name email role');
  }

  // ── FEASIBILITY ASSESSMENT ─────────────────────────────────────────────────

  /**
   * Submit technical, legal, and cost feasibility scores/notes.
   */
  async submitFeasibility(proposalId, feasibilityData, actorUser) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    assertNotAuthor(proposal, actorUser._id);

    if (proposal.status !== 'under_review') {
      throw ApiError.badRequest(
        `Feasibility can only be submitted for proposals under review. Current status: '${proposal.status}'.`
      );
    }

    const review = await getOrCreateReview(proposal);
    review.feasibility = feasibilityData;
    await review.save();

    await AuditLog.create({
      actor: actorUser._id,
      action: 'FEASIBILITY_SUBMITTED',
      entity: 'ProposalReview',
      entityId: review._id,
      after: feasibilityData
    });

    return review.populate([
      { path: 'assignedReviewers', select: 'name email role' },
      { path: 'proposal', select: 'title status author' }
    ]);
  }

  // ── DECISION ───────────────────────────────────────────────────────────────

  /**
   * Render a decision on a proposal: approved | rejected | changes_requested.
   */
  async renderDecision(proposalId, decision, note, actorUser, requestMeta = {}) {
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    assertNotAuthor(proposal, actorUser._id);

    if (!['submitted', 'under_review'].includes(proposal.status)) {
      throw ApiError.badRequest(
        `A decision can only be made on proposals in 'submitted' or 'under_review' status. Current: '${proposal.status}'.`
      );
    }

    const review = await getOrCreateReview(proposal);

    // Update review document
    review.decision = decision;
    review.decisionNote = note;
    review.decidedBy = actorUser._id;
    review.decidedAt = new Date();
    await review.save();

    // Update proposal status
    const previousStatus = proposal.status;
    proposal.status = decision; // 'approved' | 'rejected' | 'changes_requested'
    proposal.history.push({
      status: decision,
      by: actorUser._id,
      at: new Date(),
      note
    });
    await proposal.save();

    // Audit
    await AuditLog.create({
      actor: actorUser._id,
      action: 'REVIEW_DECISION',
      entity: 'Proposal',
      entityId: proposal._id,
      before: { status: previousStatus },
      after: { status: decision, note },
      ip: requestMeta.ip,
      userAgent: requestMeta.userAgent
    });

    // Notify author
    await notifyAuthorOfDecision(proposal, decision, note);

    return review.populate([
      { path: 'assignedReviewers', select: 'name email role' },
      { path: 'decidedBy', select: 'name role' },
      { path: 'proposal', select: 'title status author' }
    ]);
  }

  // ── BULK DECISION ─────────────────────────────────────────────────────────

  /**
   * Bulk approve/reject/changes_requested on multiple proposals.
   */
  async bulkDecision(proposalIds, decision, note, actorUser, requestMeta = {}) {
    const results = { succeeded: [], failed: [] };

    for (const pid of proposalIds) {
      try {
        await this.renderDecision(pid, decision, note, actorUser, requestMeta);
        results.succeeded.push(pid);
      } catch (err) {
        results.failed.push({ proposalId: pid, error: err.message });
      }
    }

    return results;
  }

  // ── REVIEW HISTORY ─────────────────────────────────────────────────────────

  /**
   * Get the full review record for a given proposal.
   */
  async getReviewHistory(proposalId) {
    const review = await ProposalReview.findOne({ proposal: proposalId })
      .populate('assignedReviewers', 'name email role')
      .populate('decidedBy', 'name email role')
      .populate({
        path: 'proposal',
        select: 'title status author history category cycle',
        populate: [
          { path: 'author', select: 'name email role' },
          { path: 'category', select: 'name slug' },
          { path: 'history.by', select: 'name role' }
        ]
      });

    if (!review) {
      throw ApiError.notFound('No review record found for this proposal.');
    }

    return review;
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  SHORTLIST / BALLOT
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Add an approved proposal to the cycle's ballot.
   * Blocked once the cycle enters voting or later.
   */
  async addToShortlist(proposalId, cycleId, order = 0, actorUser) {
    // Validate cycle
    const cycle = await BudgetCycle.findById(cycleId);
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    if (SHORTLIST_LOCKED_STATUSES.includes(cycle.status)) {
      throw ApiError.badRequest(
        `The shortlist is locked for this cycle. Cycle status '${cycle.status}' does not allow modifications.`
      );
    }

    // Validate proposal
    const proposal = await Proposal.findById(proposalId);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    if (proposal.cycle.toString() !== cycleId) {
      throw ApiError.badRequest('Proposal does not belong to the specified cycle.');
    }

    if (proposal.status !== 'approved') {
      throw ApiError.badRequest(
        `Only approved proposals can be shortlisted. Current status: '${proposal.status}'.`
      );
    }

    // Check for existing shortlist entry (unique index will also catch)
    const existing = await Shortlist.findOne({ cycle: cycleId, proposal: proposalId, ballotVisible: true });
    if (existing) {
      throw ApiError.conflict('This proposal is already on the ballot for this cycle.');
    }

    // Auto-assign order if not provided
    if (!order) {
      const lastItem = await Shortlist.findOne({ cycle: cycleId, ballotVisible: true })
        .sort({ order: -1 })
        .lean();
      order = lastItem ? lastItem.order + 1 : 1;
    }

    const entry = await Shortlist.create({
      cycle: cycleId,
      proposal: proposalId,
      addedBy: actorUser._id,
      order,
      ballotVisible: true
    });

    // Update proposal status
    proposal.status = 'shortlisted';
    proposal.history.push({
      status: 'shortlisted',
      by: actorUser._id,
      at: new Date(),
      note: `Added to ballot at position ${order}.`
    });
    await proposal.save();

    await AuditLog.create({
      actor: actorUser._id,
      action: 'SHORTLIST_ADD',
      entity: 'Shortlist',
      entityId: entry._id,
      after: { proposalId, cycleId, order }
    });

    return entry.populate([
      { path: 'proposal', select: 'title estimatedCost status author category' },
      { path: 'addedBy', select: 'name role' }
    ]);
  }

  /**
   * Public ballot list for a cycle, ordered.
   */
  async getShortlist(cycleId) {
    if (!cycleId) {
      throw ApiError.badRequest('Query parameter `cycle` is required.');
    }

    const cycle = await BudgetCycle.findById(cycleId).lean();
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    const items = await Shortlist.find({ cycle: cycleId, ballotVisible: true })
      .sort({ order: 1 })
      .populate({
        path: 'proposal',
        select: 'title description estimatedCost status author category location attachments supportersCount commentsCount',
        populate: [
          { path: 'author', select: 'name role' },
          { path: 'category', select: 'name slug icon' }
        ]
      })
      .populate('addedBy', 'name role')
      .lean();

    return {
      cycle: { _id: cycle._id, title: cycle.title, fiscalYear: cycle.fiscalYear, status: cycle.status },
      totalItems: items.length,
      items
    };
  }

  /**
   * Remove a proposal from the shortlist.
   */
  async removeFromShortlist(proposalId, actorUser) {
    const entry = await Shortlist.findOne({ proposal: proposalId, ballotVisible: true });
    if (!entry) throw ApiError.notFound('Shortlist entry not found for this proposal.');

    const cycle = await BudgetCycle.findById(entry.cycle);
    if (cycle && SHORTLIST_LOCKED_STATUSES.includes(cycle.status)) {
      throw ApiError.badRequest('Cannot modify the shortlist once voting has started.');
    }

    await entry.deleteOne();

    // Revert proposal status to approved
    const proposal = await Proposal.findById(proposalId);
    if (proposal && proposal.status === 'shortlisted') {
      proposal.status = 'approved';
      proposal.history.push({
        status: 'approved',
        by: actorUser._id,
        at: new Date(),
        note: 'Removed from ballot; status reverted to approved.'
      });
      await proposal.save();
    }

    await AuditLog.create({
      actor: actorUser._id,
      action: 'SHORTLIST_REMOVE',
      entity: 'Shortlist',
      entityId: entry._id,
      after: { proposalId }
    });

    return { removed: true };
  }

  /**
   * Reorder shortlist items in bulk.
   */
  async reorderShortlist(cycleId, items, actorUser) {
    const cycle = await BudgetCycle.findById(cycleId);
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    if (SHORTLIST_LOCKED_STATUSES.includes(cycle.status)) {
      throw ApiError.badRequest('Cannot reorder the shortlist once voting has started.');
    }

    const ops = items.map(({ proposalId, order }) => ({
      updateOne: {
        filter: { cycle: cycleId, proposal: proposalId, ballotVisible: true },
        update: { $set: { order } }
      }
    }));

    const result = await Shortlist.bulkWrite(ops);

    await AuditLog.create({
      actor: actorUser._id,
      action: 'SHORTLIST_REORDER',
      entity: 'Shortlist',
      entityId: cycleId,
      after: { items }
    });

    return { modifiedCount: result.modifiedCount };
  }
}

export const reviewService = new ReviewService();
