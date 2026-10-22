import mongoose from 'mongoose';
import {
  FundAllocation,
  Expense,
  Proposal,
  BudgetCycle,
  Shortlist,
  Ballot,
  Report,
  Notification,
  AuditLog,
  SystemSetting
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildQuery, formatPaginationMeta } from '../utils/pagination.js';
import { voteService } from './vote.service.js';

/**
 * Read numeric/string setting from SystemSetting
 */
async function getSetting(key, fallback) {
  const setting = await SystemSetting.findOne({
    key: { $in: [key, key.replace(/_/g, ''), key.toLowerCase()] }
  }).lean();
  return setting ? setting.value : fallback;
}

class FundService {
  // ── 1. AUTO-ALLOCATE FUNDS ─────────────────────────────────────────────────

  /**
   * Auto-allocate funds from voting results in rank order.
   * Supports dryRun=true to preview without persisting.
   * Total allocated will never exceed cycle.totalBudget.
   */
  async allocateFunds(cycleId, payload = {}, adminUser) {
    const cycle = await BudgetCycle.findById(cycleId);
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    // Allocation runs after voting is finalized
    if (!['tallying', 'funded'].includes(cycle.status)) {
      throw ApiError.badRequest(
        `Fund allocation can only be executed after voting is finalized (status 'tallying' or 'funded'). Current status: '${cycle.status}'.`
      );
    }

    const dryRun = Boolean(payload.dryRun);
    const configuredStrategy = await getSetting('allocation_strategy', 'skip_and_continue');
    const strategy = payload.strategy || configuredStrategy; // 'skip_and_continue' | 'stop'

    // 1. Get voting results to establish definitive rank order
    const results = await voteService.getResults(cycleId, adminUser);

    let rankedProposals = [];

    if (results.votingMethod === 'weighted') {
      rankedProposals = results.proposals.map((item, index) => ({
        proposal: item.proposal,
        rank: index + 1,
        totalPoints: item.totalPoints,
        estimatedCost: item.proposal.estimatedCost
      }));
    } else {
      // Ranked-choice IRV: winner is rank 1, followed by elimination order in reverse
      const winnerId = results.winner?._id ? results.winner._id.toString() : null;
      const seen = new Set();
      const ordered = [];

      if (results.winner) {
        ordered.push({
          proposal: results.winner,
          rank: 1,
          estimatedCost: results.winner.estimatedCost
        });
        seen.add(winnerId);
      }

      // Remaining candidates from elimination order (later elimination = higher rank)
      const reversedEliminated = [...(results.eliminatedOrder || [])].reverse();
      for (const cand of reversedEliminated) {
        const cId = cand._id ? cand._id.toString() : cand.toString();
        if (!seen.has(cId)) {
          seen.add(cId);
          ordered.push({
            proposal: cand,
            rank: ordered.length + 1,
            estimatedCost: cand.estimatedCost
          });
        }
      }

      // Any remaining shortlisted proposals not yet included
      const allShortlisted = await Shortlist.find({ cycle: cycleId, ballotVisible: true })
        .populate('proposal', 'title estimatedCost author category')
        .sort({ order: 1 })
        .lean();

      for (const s of allShortlisted) {
        if (s.proposal) {
          const sId = s.proposal._id.toString();
          if (!seen.has(sId)) {
            seen.add(sId);
            ordered.push({
              proposal: s.proposal,
              rank: ordered.length + 1,
              estimatedCost: s.proposal.estimatedCost
            });
          }
        }
      }

      rankedProposals = ordered;
    }

    if (rankedProposals.length === 0) {
      throw ApiError.badRequest('No shortlisted proposals found to allocate funds for.');
    }

    // 2. Grant funding in rank order while remaining budget >= proposal cost
    let remainingBudget = cycle.totalBudget;
    const allocationDecisions = [];

    for (const item of rankedProposals) {
      const cost = Number(item.estimatedCost) || 0;

      if (remainingBudget >= cost && cost > 0) {
        // Funded!
        remainingBudget -= cost;
        allocationDecisions.push({
          proposal: item.proposal,
          proposalId: item.proposal._id,
          rank: item.rank,
          amountAllocated: cost,
          cost,
          isFunded: true
        });
      } else {
        // Not funded due to insufficient remaining budget
        allocationDecisions.push({
          proposal: item.proposal,
          proposalId: item.proposal._id,
          rank: item.rank,
          amountAllocated: 0,
          cost,
          isFunded: false,
          reason: cost > remainingBudget ? 'Exceeds remaining cycle budget' : 'Zero cost'
        });

        if (strategy === 'stop') {
          // Stop allocation immediately upon encountering first deficit
          break;
        }
      }
    }

    const totalAllocated = cycle.totalBudget - remainingBudget;
    const fundedItems = allocationDecisions.filter((a) => a.isFunded);
    const notFundedItems = allocationDecisions.filter((a) => !a.isFunded);

    // If dry run, return preview calculation without persisting
    if (dryRun) {
      return {
        dryRun: true,
        cycleId: cycle._id,
        cycleTitle: cycle.title,
        totalBudget: cycle.totalBudget,
        totalAllocated,
        remainingBudget,
        strategy,
        fundedCount: fundedItems.length,
        notFundedCount: notFundedItems.length,
        allocations: allocationDecisions
      };
    }

    // 3. Persist allocations (Transaction with fallback for standalone environments)
    let session = null;
    try {
      session = await mongoose.startSession();
      session.startTransaction();
    } catch {
      session = null; // Standalone MongoDB does not support transactions
    }

    try {
      const opts = session ? { session } : {};

      // Clear any prior allocations for this cycle
      await FundAllocation.deleteMany({ cycle: cycleId }, opts);

      // Create new FundAllocation documents
      const allocationDocs = fundedItems.map((item) => ({
        cycle: cycleId,
        proposal: item.proposalId,
        amountAllocated: item.amountAllocated,
        rank: item.rank,
        allocatedBy: adminUser._id,
        status: 'allocated',
        note: `Auto-allocated in rank order #${item.rank} under '${strategy}' strategy.`
      }));

      if (allocationDocs.length > 0) {
        await FundAllocation.insertMany(allocationDocs, opts);
      }

      // Update proposal statuses to funded or not_funded
      for (const item of allocationDecisions) {
        const newStatus = item.isFunded ? 'funded' : 'not_funded';
        await Proposal.findByIdAndUpdate(
          item.proposalId,
          {
            status: newStatus,
            $push: {
              history: {
                status: newStatus,
                by: adminUser._id,
                at: new Date(),
                note: item.isFunded
                  ? `Funded via PB allocation (Rank #${item.rank}, $${item.amountAllocated}).`
                  : `Not funded (Rank #${item.rank}, required $${item.cost}, remaining budget was $${remainingBudget}).`
              }
            }
          },
          opts
        );
      }

      // Transition cycle status to funded
      cycle.status = 'funded';
      await cycle.save(opts);

      if (session) {
        await session.commitTransaction();
      }
    } catch (err) {
      if (session) {
        await session.abortTransaction();
      }
      throw err;
    } finally {
      if (session) {
        session.endSession();
      }
    }

    // 4. Create Audit Log
    await AuditLog.create({
      actor: adminUser._id,
      action: 'FUNDS_ALLOCATED',
      entity: 'BudgetCycle',
      entityId: cycle._id,
      after: {
        totalBudget: cycle.totalBudget,
        totalAllocated,
        remainingBudget,
        strategy,
        fundedCount: fundedItems.length,
        notFundedCount: notFundedItems.length
      }
    });

    // 5. Asynchronously notify proposal authors and voters
    this.sendAllocationNotifications(cycle, allocationDecisions).catch(() => {});

    return {
      dryRun: false,
      cycleId: cycle._id,
      cycleTitle: cycle.title,
      totalBudget: cycle.totalBudget,
      totalAllocated,
      remainingBudget,
      strategy,
      fundedCount: fundedItems.length,
      notFundedCount: notFundedItems.length,
      allocations: allocationDecisions
    };
  }

  /**
   * Helper to dispatch notifications to authors and voters
   */
  async sendAllocationNotifications(cycle, decisions) {
    try {
      const authorIdsNotified = new Set();

      // Notify authors of their funding outcomes
      for (const item of decisions) {
        const authorId = item.proposal.author?._id || item.proposal.author;
        if (authorId) {
          authorIdsNotified.add(authorId.toString());
          await Notification.create({
            user: authorId,
            type: item.isFunded ? 'proposal_funded' : 'proposal_not_funded',
            title: item.isFunded ? '🎉 Your Proposal has been Funded!' : 'Proposal Allocation Update',
            message: item.isFunded
              ? `Congratulations! Your proposal "${item.proposal.title}" has been awarded $${item.amountAllocated} in municipal funding.`
              : `Your proposal "${item.proposal.title}" was not selected for funding this cycle due to budget limits.`,
            link: `/proposals/${item.proposalId}`,
            meta: { cycleId: cycle._id, proposalId: item.proposalId, isFunded: item.isFunded }
          });
        }
      }

      // Notify participating voters
      const activeBallots = await Ballot.find({ cycle: cycle._id, status: 'active' }).select('voter').lean();
      const uniqueVoters = [...new Set(activeBallots.map((b) => b.voter.toString()))];

      const voterNotifications = [];
      for (const voterId of uniqueVoters) {
        if (!authorIdsNotified.has(voterId)) {
          voterNotifications.push({
            user: voterId,
            type: 'cycle_allocations_announced',
            title: 'Funding Allocation Results Announced',
            message: `Official budget allocation results for "${cycle.title}" have been announced. See the funded community projects!`,
            link: `/funds/${cycle._id}/breakdown`,
            meta: { cycleId: cycle._id }
          });
        }
      }

      if (voterNotifications.length > 0) {
        await Notification.insertMany(voterNotifications);
      }
    } catch {
      // Non-blocking notification dispatch
    }
  }

  // ── 2. GET BREAKDOWN (public) ──────────────────────────────────────────────

  /**
   * Get complete budget, per-category, and per-proposal allocation breakdown
   */
  async getBreakdown(cycleId) {
    const cycle = await BudgetCycle.findById(cycleId).lean();
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    const allocations = await FundAllocation.find({ cycle: cycleId, status: { $ne: 'revoked' } })
      .populate({
        path: 'proposal',
        select: 'title estimatedCost category status supportersCount',
        populate: { path: 'category', select: 'name icon' }
      })
      .sort({ rank: 1 })
      .lean();

    const proposalIds = allocations.map((a) => a.proposal?._id).filter(Boolean);

    // Fetch expenses incurred for these proposals
    const expenses = await Expense.find({ proposal: { $in: proposalIds } }).lean();

    const spentMap = {};
    for (const exp of expenses) {
      const pId = exp.proposal.toString();
      spentMap[pId] = (spentMap[pId] || 0) + exp.amount;
    }

    let totalAllocated = 0;
    let totalSpent = 0;
    const categoryMap = {};

    const perProposal = allocations.map((alloc) => {
      const prop = alloc.proposal || {};
      const allocated = alloc.amountAllocated || 0;
      const spent = spentMap[prop._id?.toString()] || 0;
      const remaining = allocated - spent;

      totalAllocated += allocated;
      totalSpent += spent;

      // Group by Category
      const cat = prop.category || { name: 'Uncategorized', _id: 'uncategorized' };
      const catKey = cat._id.toString();
      if (!categoryMap[catKey]) {
        categoryMap[catKey] = {
          category: cat,
          allocated: 0,
          spent: 0,
          proposalCount: 0
        };
      }
      categoryMap[catKey].allocated += allocated;
      categoryMap[catKey].spent += spent;
      categoryMap[catKey].proposalCount += 1;

      return {
        allocationId: alloc._id,
        proposal: {
          _id: prop._id,
          title: prop.title,
          estimatedCost: prop.estimatedCost,
          status: prop.status
        },
        rank: alloc.rank,
        amountAllocated: allocated,
        amountSpent: spent,
        remainingAllocation: remaining,
        status: alloc.status
      };
    });

    const totalBudget = cycle.totalBudget || 0;
    const remainingBudget = totalBudget - totalAllocated;

    return {
      cycleId: cycle._id,
      cycleTitle: cycle.title,
      cycleStatus: cycle.status,
      totalBudget,
      totalAllocated,
      remainingBudget,
      totalSpent,
      perCategory: Object.values(categoryMap),
      perProposal
    };
  }

  // ── 3. RECORD EXPENSE ──────────────────────────────────────────────────────

  /**
   * Record an expense with receipt upload.
   * Rejects if it exceeds the remaining allocated funding for the proposal.
   */
  async recordExpense(payload, file, actorUser) {
    const proposal = await Proposal.findById(payload.proposal);
    if (!proposal) throw ApiError.notFound('Proposal not found.');

    const allocation = await FundAllocation.findOne({
      proposal: payload.proposal,
      status: { $ne: 'revoked' }
    });

    if (!allocation) {
      throw ApiError.badRequest('This proposal does not have an active funding allocation.');
    }

    // Calculate current spent
    const existingExpenses = await Expense.find({ proposal: payload.proposal }).lean();
    const currentSpent = existingExpenses.reduce((sum, e) => sum + e.amount, 0);
    const remainingAllocation = allocation.amountAllocated - currentSpent;

    const amount = Number(payload.amount);
    if (amount > remainingAllocation) {
      throw ApiError.badRequest(
        `Expense amount ($${amount}) exceeds the remaining allocation for this proposal ($${remainingAllocation}). Total allocated: $${allocation.amountAllocated}, already spent: $${currentSpent}.`
      );
    }

    // Determine receipt URL
    let receiptUrl = payload.receiptUrl || '';
    if (file) {
      receiptUrl = `/uploads/expenses/${file.filename}`;
    }

    const expense = await Expense.create({
      proposal: payload.proposal,
      allocation: allocation._id,
      amount,
      vendor: payload.vendor,
      description: payload.description,
      date: payload.date || new Date(),
      receiptUrl,
      recordedBy: actorUser._id
    });

    return expense.populate([
      { path: 'proposal', select: 'title estimatedCost' },
      { path: 'recordedBy', select: 'name email role' }
    ]);
  }

  // ── 4. LIST EXPENSES (public) ──────────────────────────────────────────────

  /**
   * Public list of expenses with filters and pagination
   */
  async getExpenses(queryParams = {}) {
    const { page, limit, skip, sort } = buildQuery(queryParams, {
      allowedFilterFields: ['proposal', 'vendor'],
      allowedSortFields: ['date', 'amount', 'createdAt'],
      defaultSort: '-date'
    });

    const filter = {};
    if (queryParams.proposal) {
      filter.proposal = queryParams.proposal;
    }
    if (queryParams.vendor) {
      filter.vendor = new RegExp(queryParams.vendor, 'i');
    }
    if (queryParams.startDate || queryParams.endDate) {
      filter.date = {};
      if (queryParams.startDate) filter.date.$gte = new Date(queryParams.startDate);
      if (queryParams.endDate) filter.date.$lte = new Date(queryParams.endDate);
    }

    const [total, data] = await Promise.all([
      Expense.countDocuments(filter),
      Expense.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('proposal', 'title estimatedCost category status')
        .populate('recordedBy', 'name role')
        .lean()
    ]);

    return { data, meta: formatPaginationMeta(total, page, limit) };
  }

  // ── 5. TRANSPARENCY REPORT (public) ────────────────────────────────────────

  /**
   * Public transparency report: budget, votes summary, allocations, spending to date
   */
  async getTransparencyReport(cycleId, currentUser) {
    const cycle = await BudgetCycle.findById(cycleId).lean();
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    const isPrivileged = currentUser && ['official', 'admin'].includes(currentUser.role);

    const report = await Report.findOne({
      cycle: cycleId,
      type: 'transparency_report'
    })
      .sort({ createdAt: -1 })
      .populate('generatedBy', 'name role')
      .lean();

    if (!report || (!report.isPublished && !isPrivileged)) {
      throw ApiError.notFound('The transparency report for this budget cycle has not been published yet.');
    }

    return report;
  }

  // ── 6. GENERATE REPORT (official/admin) ─────────────────────────────────────

  /**
   * Build and save a transparency report snapshot
   */
  async generateTransparencyReport(cycleId, payload = {}, adminUser) {
    const cycle = await BudgetCycle.findById(cycleId).lean();
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    const breakdown = await this.getBreakdown(cycleId);
    const turnout = await voteService.getTurnout(cycleId);

    const snapshotData = {
      cycle: {
        _id: cycle._id,
        title: cycle.title,
        fiscalYear: cycle.fiscalYear,
        totalBudget: cycle.totalBudget,
        status: cycle.status,
        votingMethod: cycle.votingMethod
      },
      votingSummary: {
        turnoutCount: turnout.turnoutCount,
        eligibleVotersCount: turnout.eligibleVotersCount,
        turnoutPercent: turnout.turnoutPercent
      },
      financialSummary: {
        totalBudget: breakdown.totalBudget,
        totalAllocated: breakdown.totalAllocated,
        remainingBudget: breakdown.remainingBudget,
        totalSpent: breakdown.totalSpent
      },
      categoryBreakdown: breakdown.perCategory,
      proposals: breakdown.perProposal
    };

    const summary =
      payload.summary ||
      `Transparency and allocation report for ${cycle.title} (${cycle.fiscalYear}). Total allocated: $${breakdown.totalAllocated} across ${breakdown.perProposal.length} projects.`;

    const report = await Report.create({
      cycle: cycleId,
      type: 'transparency_report',
      data: snapshotData,
      summary,
      isPublished: false,
      generatedBy: adminUser._id
    });

    return report;
  }

  // ── 7. PUBLISH REPORT (official/admin) ──────────────────────────────────────

  /**
   * Publish transparency report
   */
  async publishReport(cycleId) {
    const report = await Report.findOne({
      cycle: cycleId,
      type: 'transparency_report'
    }).sort({ createdAt: -1 });

    if (!report) {
      throw ApiError.notFound('No transparency report found for this cycle. Please generate the report first.');
    }

    report.isPublished = true;
    report.publishedAt = new Date();
    await report.save();

    return report;
  }

  // ── 8. ADJUST ALLOCATION (official/admin) ───────────────────────────────────

  /**
   * Manually adjust an allocation with mandatory justification and audit log
   */
  async adjustAllocation(allocationId, payload, adminUser) {
    const allocation = await FundAllocation.findById(allocationId);
    if (!allocation) throw ApiError.notFound('Fund allocation not found.');

    const justification = payload.justification || payload.note;
    if (!justification || justification.trim().length < 5) {
      throw ApiError.badRequest('A mandatory justification note (at least 5 characters) is required for allocation adjustments.');
    }

    const before = {
      amountAllocated: allocation.amountAllocated,
      status: allocation.status,
      note: allocation.note
    };

    // Budget check
    if (payload.amountAllocated !== undefined) {
      const newAmount = Number(payload.amountAllocated);
      const cycle = await BudgetCycle.findById(allocation.cycle);

      const otherAllocations = await FundAllocation.find({
        cycle: allocation.cycle,
        _id: { $ne: allocation._id },
        status: { $ne: 'revoked' }
      }).lean();

      const otherTotal = otherAllocations.reduce((s, a) => s + a.amountAllocated, 0);
      if (otherTotal + newAmount > cycle.totalBudget) {
        throw ApiError.badRequest(
          `Adjustment causes total allocations ($${otherTotal + newAmount}) to exceed cycle budget ($${cycle.totalBudget}).`
        );
      }

      // Check against already spent expenses
      const spent = (await Expense.find({ proposal: allocation.proposal }).lean()).reduce(
        (s, e) => s + e.amount,
        0
      );
      if (newAmount < spent) {
        throw ApiError.badRequest(
          `Cannot reduce allocation to $${newAmount}; $${spent} has already been spent on this project.`
        );
      }

      allocation.amountAllocated = newAmount;
    }

    if (payload.status) {
      allocation.status = payload.status;
    }

    allocation.note = justification;
    await allocation.save();

    // Write Audit Log
    await AuditLog.create({
      actor: adminUser._id,
      action: 'ALLOCATION_ADJUSTED',
      entity: 'FundAllocation',
      entityId: allocation._id,
      before,
      after: {
        amountAllocated: allocation.amountAllocated,
        status: allocation.status,
        note: justification
      }
    });

    return allocation.populate('proposal', 'title estimatedCost status');
  }

  // ── 9. EXPORT REPORT (CSV/PDF) ─────────────────────────────────────────────

  /**
   * Export transparency data as CSV
   */
  async exportReport(cycleId, format = 'csv') {
    const breakdown = await this.getBreakdown(cycleId);

    if (format.toLowerCase() === 'csv') {
      const headers = ['Rank', 'Proposal ID', 'Title', 'Estimated Cost', 'Allocated', 'Spent', 'Remaining', 'Status'];
      const rows = breakdown.perProposal.map((p) => [
        p.rank,
        `"${p.proposal._id}"`,
        `"${(p.proposal.title || '').replace(/"/g, '""')}"`,
        p.proposal.estimatedCost,
        p.amountAllocated,
        p.amountSpent,
        p.remainingAllocation,
        `"${p.status}"`
      ]);

      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      return {
        format: 'csv',
        filename: `report-cycle-${cycleId}.csv`,
        contentType: 'text/csv',
        data: csvContent
      };
    }

    // Default to structured JSON if other formats requested
    return {
      format: 'json',
      filename: `report-cycle-${cycleId}.json`,
      contentType: 'application/json',
      data: breakdown
    };
  }
}

export const fundService = new FundService();
