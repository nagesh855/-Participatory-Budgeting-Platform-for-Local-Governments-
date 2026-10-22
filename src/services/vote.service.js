import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import {
  Ballot,
  BudgetCycle,
  Shortlist,
  User,
  Report,
  AuditLog,
  SystemSetting,
  IdentityToken,
  VoteParticipation
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { hashToken } from '../utils/token.js';
import { getIO } from '../sockets/index.js';
import { computeInstantRunoff } from './rankedChoice.service.js';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Generate a SHA-256 ballot receipt hash
 * @param {string|mongoose.Types.ObjectId} ballotId
 * @param {string} secret
 * @param {Date} timestamp
 * @returns {string}
 */
export const generateReceiptHash = (ballotId, secret, timestamp) => {
  const tsString = timestamp instanceof Date ? timestamp.toISOString() : new Date(timestamp).toISOString();
  return crypto
    .createHash('sha256')
    .update(`${ballotId}:${secret}:${tsString}`)
    .digest('hex');
};

/**
 * Read numeric/boolean setting from SystemSetting
 */
async function getSetting(key, fallback) {
  const setting = await SystemSetting.findOne({
    key: { $in: [key, key.replace(/_/g, ''), key.toLowerCase()] }
  }).lean();
  return setting ? setting.value : fallback;
}

// ─── Service Class ───────────────────────────────────────────────────────────

class VoteService {
  async assertIdentityToken(rawToken, voterUser, cycleId) {
    if (!rawToken) throw ApiError.unauthorized('A verified identity token is required to vote in this cycle.');
    let payload;
    try { payload = jwt.verify(rawToken, env.IDENTITY_TOKEN_SECRET, { issuer: 'civic-voice-identity' }); }
    catch { throw ApiError.unauthorized('The identity token is invalid or expired. Verify your identity again.'); }
    if (payload.purpose !== 'vote_identity' || String(payload.sub) !== String(voterUser._id) || String(payload.cycleId) !== String(cycleId) || !payload.jti) {
      throw ApiError.unauthorized('The identity token is not valid for this account and cycle.');
    }
    const record = await IdentityToken.findOne({ jtiHash: hashToken(payload.jti), user: voterUser._id, cycle: cycleId, expiresAt: { $gt: new Date() }, usedAt: null });
    if (!record || record.method !== payload.method) throw ApiError.conflict('The identity token has already been used or expired. Verify your identity again.');
    const cycle = await BudgetCycle.findById(cycleId).select('votingConfig.identityMethods').lean();
    const methodFlag = { webauthn: 'webauthn', face: 'faceCheck', aadhaar: 'aadhaar', otp: 'otpFallback' }[record.method];
    if (!cycle?.votingConfig?.identityMethods?.[methodFlag]) throw ApiError.forbidden('The method used for identity verification is no longer enabled for this cycle.');
    return { payload, record };
  }

  async consumeIdentityToken(rawToken, voterUser, cycleId) {
    const { payload, record } = await this.assertIdentityToken(rawToken, voterUser, cycleId);
    const consumed = await IdentityToken.findOneAndUpdate(
      { _id: record._id, usedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { usedAt: new Date() } },
      { new: true }
    );
    if (!consumed) throw ApiError.conflict('The identity token has already been used. Verify your identity again.');
    return payload;
  }

  /**
   * Verify voter eligibility and voting window timing
   * @param {object} voterUser
   * @param {string|mongoose.Types.ObjectId} cycleId
   * @returns {Promise<object>} BudgetCycle doc
   */
  async assertVotingEligibility(voterUser, cycleId) {
    if (!voterUser) {
      throw ApiError.unauthorized('Authentication required to cast a ballot.');
    }

    if (!voterUser.isResidencyVerified) {
      throw ApiError.forbidden('Forbidden: Verified municipal residency is required to vote in participatory budgeting.');
    }

    if (voterUser.status === 'suspended') {
      throw ApiError.forbidden('Your account is currently suspended. You cannot participate in voting.');
    }

    const cycle = await BudgetCycle.findById(cycleId);
    if (!cycle) {
      throw ApiError.notFound('Budget cycle not found.');
    }

    if (cycle.status !== 'voting') {
      throw ApiError.badRequest(
        `Voting is not currently open for this cycle. Current cycle status is '${cycle.status}'.`
      );
    }

    const now = new Date();
    const windowStart = new Date(cycle.votingWindow?.start);
    const windowEnd = new Date(cycle.votingWindow?.end);

    if (now < windowStart) {
      throw ApiError.badRequest(`Voting window has not opened yet. Starts at ${windowStart.toISOString()}.`);
    }

    if (now > windowEnd) {
      throw ApiError.badRequest(`Voting window closed at ${windowEnd.toISOString()}. Ballots can no longer be cast or modified.`);
    }

    return cycle;
  }

  /**
   * Validates voting payload against cycle method, shortlisted proposals, and constraints
   */
  async validateBallotPayload(cycle, payload) {
    // 1. Fetch valid shortlisted proposals on the ballot for this cycle
    const shortlist = await Shortlist.find({
      cycle: cycle._id,
      ballotVisible: true
    }).select('proposal').lean();

    const validProposalIds = shortlist.map((s) => s.proposal.toString());

    if (validProposalIds.length === 0) {
      throw ApiError.badRequest('No shortlisted proposals are currently available on the ballot for this cycle.');
    }

    // 2. Validate Weighted Method
    if (cycle.votingMethod === 'weighted') {
      if (!Array.isArray(payload.allocations) || payload.allocations.length === 0) {
        throw ApiError.badRequest('Weighted voting requires an "allocations" array of proposals and points.');
      }

      const pointsPerVoter = cycle.votingConfig?.pointsPerVoter || 100;
      const allowFewer = cycle.votingConfig?.allowFewerPoints || (await getSetting('allow_fewer_voting_points', false));

      const seenProposals = new Set();
      let totalAllocated = 0;

      for (const item of payload.allocations) {
        const propIdStr = item.proposal ? item.proposal.toString() : '';

        if (!validProposalIds.includes(propIdStr)) {
          throw ApiError.badRequest(`Proposal ${propIdStr} is not on the ballot for this budget cycle.`);
        }

        if (seenProposals.has(propIdStr)) {
          throw ApiError.badRequest(`Duplicate allocation: proposal ${propIdStr} cannot be allocated points more than once.`);
        }
        seenProposals.add(propIdStr);

        const points = Number(item.points);
        if (isNaN(points) || points < 0 || !Number.isInteger(points)) {
          throw ApiError.badRequest(`Point allocation for proposal ${propIdStr} must be a non-negative integer.`);
        }

        totalAllocated += points;
      }

      if (allowFewer) {
        if (totalAllocated <= 0 || totalAllocated > pointsPerVoter) {
          throw ApiError.badRequest(
            `Total points allocated must be greater than 0 and cannot exceed ${pointsPerVoter}. Current: ${totalAllocated}.`
          );
        }
      } else {
        if (totalAllocated !== pointsPerVoter) {
          throw ApiError.badRequest(
            `You must distribute exactly ${pointsPerVoter} points across proposals. Current total: ${totalAllocated}.`
          );
        }
      }
    }

    // 3. Validate Ranked-Choice Method
    if (cycle.votingMethod === 'ranked_choice') {
      if (!Array.isArray(payload.rankings) || payload.rankings.length === 0) {
        throw ApiError.badRequest('Ranked-choice voting requires a "rankings" array of preferred proposals.');
      }

      const maxRanked = cycle.votingConfig?.maxRankedChoices || 5;
      if (payload.rankings.length > maxRanked) {
        throw ApiError.badRequest(`You may rank at most ${maxRanked} proposals. Provided: ${payload.rankings.length}.`);
      }

      const seenProposals = new Set();
      const ranks = [];

      for (const item of payload.rankings) {
        const propIdStr = item.proposal ? item.proposal.toString() : '';

        if (!validProposalIds.includes(propIdStr)) {
          throw ApiError.badRequest(`Proposal ${propIdStr} is not on the ballot for this budget cycle.`);
        }

        if (seenProposals.has(propIdStr)) {
          throw ApiError.badRequest(`Duplicate ranking: proposal ${propIdStr} cannot be ranked more than once.`);
        }
        seenProposals.add(propIdStr);

        const rank = Number(item.rank);
        if (isNaN(rank) || rank < 1 || !Number.isInteger(rank)) {
          throw ApiError.badRequest(`Rank position for proposal ${propIdStr} must be a positive integer starting from 1.`);
        }
        ranks.push(rank);
      }

      // Check contiguous ranking starting from 1 with no gaps
      ranks.sort((a, b) => a - b);
      for (let i = 0; i < ranks.length; i++) {
        if (ranks[i] !== i + 1) {
          throw ApiError.badRequest(
            `Ranks must be contiguous integers starting from 1 with no gaps. Found: ${ranks.join(', ')}.`
          );
        }
      }
    }

    return true;
  }

  // ── 1. CAST BALLOT ──────────────────────────────────────────────────────────

  /**
   * Cast a new ballot for the specified cycle
   */
  async castVote(cycleId, payload, voterUser, idempotencyKey, identityToken) {
    if (idempotencyKey) {
      const replay = await Ballot.findOne({ cycle: cycleId, voter: voterUser._id, idempotencyKey });
      if (replay) {
        return { ballot: this.sanitizeBallot(replay), receipt: { receiptHash: replay.receiptHash, castAt: replay.castAt } };
      }
    }
    const cycle = await this.assertVotingEligibility(voterUser, cycleId);
    await this.validateBallotPayload(cycle, payload);

    if (cycle.votingConfig?.requireIdentityVerification) {
      await this.consumeIdentityToken(identityToken, voterUser, cycleId);
      const participation = await VoteParticipation.findOne({ cycle: cycleId, voter: voterUser._id });
      if (participation) throw ApiError.conflict('You have already participated in this cycle.');
      const ballotId = new mongoose.Types.ObjectId();
      const castAt = new Date();
      const secret = crypto.randomBytes(16).toString('hex');
      const receiptHash = generateReceiptHash(ballotId, secret, castAt);
      let ballot;
      let voteParticipation;
      try { voteParticipation = await VoteParticipation.create({ cycle: cycleId, voter: voterUser._id, castAt }); }
      catch (error) {
        if (error.code === 11000) throw ApiError.conflict('You have already participated in this budget cycle.');
        throw error;
      }
      try {
        ballot = await Ballot.create({
          _id: ballotId,
          cycle: cycleId,
          method: cycle.votingMethod,
          allocations: payload.allocations || [],
          rankings: payload.rankings || [],
          receiptHash,
          ...(idempotencyKey ? { idempotencyKey } : {}),
          status: 'active',
          castAt
        });
      } catch (error) {
        await VoteParticipation.deleteOne({ _id: voteParticipation._id });
        if (error.code === 11000) throw ApiError.conflict('You have already participated in this budget cycle.');
        throw error;
      }
      await this.emitTurnoutUpdate(cycleId);
      return { ballot: this.sanitizeBallot(ballot), receipt: { receiptHash, secret, castAt } };
    }

    // Check for existing ballot
    const existing = await Ballot.findOne({ cycle: cycleId, voter: voterUser._id });
    if (existing && existing.status === 'active') {
      throw ApiError.conflict(
        'You have already cast a ballot for this budget cycle. You may update or withdraw your ballot before voting ends.'
      );
    }

    const ballotId = existing ? existing._id : new mongoose.Types.ObjectId();
    const secret = crypto.randomBytes(16).toString('hex');
    const castAt = new Date();
    const receiptHash = generateReceiptHash(ballotId, secret, castAt);

    let ballot;
    if (existing && existing.status === 'withdrawn') {
      // Re-activate previously withdrawn ballot
      existing.status = 'active';
      existing.method = cycle.votingMethod;
      existing.allocations = payload.allocations || [];
      existing.rankings = payload.rankings || [];
      existing.receiptHash = receiptHash;
      existing.castAt = castAt;
      existing.idempotencyKey = idempotencyKey;
      await existing.save();
      ballot = existing;
    } else {
      try {
        ballot = await Ballot.create({
          _id: ballotId,
          cycle: cycleId,
          voter: voterUser._id,
          method: cycle.votingMethod,
          allocations: payload.allocations || [],
          rankings: payload.rankings || [],
          receiptHash,
          ...(idempotencyKey ? { idempotencyKey } : {}),
          status: 'active',
          castAt
        });
      } catch (err) {
        // Handle race condition on duplicate key
        if (err.code === 11000) {
          throw ApiError.conflict('You have already cast a ballot for this budget cycle.');
        }
        throw err;
      }
    }

    // Emit real-time turnout update
    await this.emitTurnoutUpdate(cycleId);

    return {
      ballot: this.sanitizeBallot(ballot),
      receipt: {
        receiptHash,
        secret,
        castAt
      }
    };
  }

  // ── 2. UPDATE BALLOT ────────────────────────────────────────────────────────

  /**
   * Update an existing ballot while voting is open (keeps audit log without exposing contents)
   */
  async updateVote(cycleId, payload, voterUser, idempotencyKey, identityToken) {
    if (idempotencyKey) {
      const replay = await Ballot.findOne({ cycle: cycleId, voter: voterUser._id, idempotencyKey });
      if (replay) {
        return { ballot: this.sanitizeBallot(replay), receipt: { receiptHash: replay.receiptHash, castAt: replay.castAt } };
      }
    }
    const cycle = await this.assertVotingEligibility(voterUser, cycleId);
    if (cycle.votingConfig?.requireIdentityVerification) {
      await this.consumeIdentityToken(identityToken, voterUser, cycleId);
      throw ApiError.conflict('Votes in this cycle cannot be changed after submission because identity and ballot records are intentionally unlinked.');
    }
    await this.validateBallotPayload(cycle, payload);

    const ballot = await Ballot.findOne({
      cycle: cycleId,
      voter: voterUser._id,
      status: 'active'
    });

    if (!ballot) {
      throw ApiError.notFound('No active ballot found for this cycle to update. Please cast a ballot first.');
    }

    const secret = crypto.randomBytes(16).toString('hex');
    const castAt = new Date();
    const receiptHash = generateReceiptHash(ballot._id, secret, castAt);

    ballot.method = cycle.votingMethod;
    ballot.allocations = payload.allocations || [];
    ballot.rankings = payload.rankings || [];
    ballot.receiptHash = receiptHash;
    ballot.castAt = castAt;
    ballot.idempotencyKey = idempotencyKey;
    await ballot.save();

    // Audit trail WITHOUT exposing secret voting contents
    await AuditLog.create({
      actor: voterUser._id,
      action: 'BALLOT_UPDATED',
      entity: 'Ballot',
      entityId: ballot._id,
      after: {
        cycleId,
        castAt
      }
    });

    return {
      ballot: this.sanitizeBallot(ballot),
      receipt: {
        receiptHash,
        secret,
        castAt
      }
    };
  }

  // ── 3. WITHDRAW BALLOT ──────────────────────────────────────────────────────

  /**
   * Withdraw a ballot while voting is open
   */
  async withdrawVote(cycleId, voterUser) {
    // Check cycle voting window
    const cycle = await this.assertVotingEligibility(voterUser, cycleId);
    if (cycle.votingConfig?.requireIdentityVerification) throw ApiError.conflict('Votes in this cycle cannot be withdrawn because identity and ballot records are intentionally unlinked.');

    const ballot = await Ballot.findOne({
      cycle: cycleId,
      voter: voterUser._id,
      status: 'active'
    });

    if (!ballot) {
      throw ApiError.notFound('No active ballot found to withdraw.');
    }

    ballot.status = 'withdrawn';
    await ballot.save();

    // Audit trail without exposing contents
    await AuditLog.create({
      actor: voterUser._id,
      action: 'BALLOT_WITHDRAWN',
      entity: 'Ballot',
      entityId: ballot._id,
      after: {
        cycleId,
        status: 'withdrawn'
      }
    });

    await this.emitTurnoutUpdate(cycleId);

    return {
      withdrawn: true,
      message: 'Your ballot has been successfully withdrawn. You may cast a new ballot before voting closes.'
    };
  }

  // ── 4. GET MY STATUS ────────────────────────────────────────────────────────

  /**
   * Get voter's own ballot status and receipt
   */
  async getMyStatus(cycleId, voterUser) {
    const cycle = await BudgetCycle.findById(cycleId).select('votingConfig.requireIdentityVerification').lean();
    if (cycle?.votingConfig?.requireIdentityVerification) {
      const participation = await VoteParticipation.findOne({ cycle: cycleId, voter: voterUser._id }).select('castAt').lean();
      return { hasVoted: Boolean(participation), status: participation ? 'active' : 'none', castAt: participation?.castAt || null, ballot: null, receiptHash: null };
    }
    const ballot = await Ballot.findOne({
      cycle: cycleId,
      voter: voterUser._id
    })
      .populate('allocations.proposal', 'title estimatedCost')
      .populate('rankings.proposal', 'title estimatedCost')
      .lean();

    if (!ballot) {
      return {
        hasVoted: false,
        status: 'none',
        castAt: null,
        ballot: null,
        receiptHash: null
      };
    }

    return {
      hasVoted: ballot.status === 'active',
      status: ballot.status,
      castAt: ballot.castAt,
      ballot: this.sanitizeBallot(ballot),
      receiptHash: ballot.receiptHash
    };
  }

  // ── 5. GET RESULTS ──────────────────────────────────────────────────────────

  /**
   * Get results: sum of points for weighted; round-by-round IRV for ranked_choice.
   * Hidden until tallying/closed phase, except for official turnout.
   */
  async getResults(cycleId, currentUser) {
    const cycle = await BudgetCycle.findById(cycleId).lean();
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    const isPrivileged = currentUser && ['official', 'admin'].includes(currentUser.role);
    const resultsPubliclyVisible = ['tallying', 'funded', 'implementation', 'closed'].includes(cycle.status);

    if (!resultsPubliclyVisible && !isPrivileged) {
      throw ApiError.forbidden(
        `Voting results are secret while voting is in progress. Results will be published once the cycle enters the tallying phase. Current cycle status is '${cycle.status}'.`
      );
    }

    const activeBallots = await Ballot.find({
      cycle: cycleId,
      status: 'active'
    }).lean();

    // Fetch all shortlisted proposals for this cycle to populate full proposal metadata
    const shortlist = await Shortlist.find({ cycle: cycleId, ballotVisible: true })
      .populate({
        path: 'proposal',
        select: 'title description estimatedCost category location supportersCount author status',
        populate: [
          { path: 'category', select: 'name icon' },
          { path: 'author', select: 'name' }
        ]
      })
      .sort({ order: 1 })
      .lean();

    const proposalMap = {};
    for (const s of shortlist) {
      if (s.proposal) {
        proposalMap[s.proposal._id.toString()] = s.proposal;
      }
    }

    if (cycle.votingMethod === 'weighted') {
      return this.computeWeightedResults(activeBallots, proposalMap, cycle);
    } else {
      return this.computeRankedChoiceResults(activeBallots, proposalMap, cycle);
    }
  }

  /**
   * Compute weighted voting results
   */
  computeWeightedResults(activeBallots, proposalMap, _cycle) {
    const tally = {};
    const voterCountMap = {};

    for (const propId of Object.keys(proposalMap)) {
      tally[propId] = 0;
      voterCountMap[propId] = 0;
    }

    let totalPointsCast = 0;

    for (const ballot of activeBallots) {
      if (Array.isArray(ballot.allocations)) {
        for (const alloc of ballot.allocations) {
          const propIdStr = alloc.proposal.toString();
          if (tally[propIdStr] !== undefined) {
            tally[propIdStr] += alloc.points;
            if (alloc.points > 0) {
              voterCountMap[propIdStr] += 1;
            }
            totalPointsCast += alloc.points;
          }
        }
      }
    }

    const rankedProposals = Object.keys(proposalMap)
      .map((propId) => ({
        proposal: proposalMap[propId],
        totalPoints: tally[propId] || 0,
        supporters: voterCountMap[propId] || 0,
        percentageOfTotalPoints:
          totalPointsCast > 0
            ? Number((((tally[propId] || 0) / totalPointsCast) * 100).toFixed(2))
            : 0
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints || b.supporters - a.supporters);

    return {
      votingMethod: 'weighted',
      totalBallots: activeBallots.length,
      totalPointsCast,
      proposals: rankedProposals
    };
  }

  /**
   * Compute ranked-choice IRV results
   */
  computeRankedChoiceResults(activeBallots, proposalMap, _cycle) {
    const candidateIds = Object.keys(proposalMap);
    const irvResult = computeInstantRunoff(candidateIds, activeBallots);

    // Decorate round tallies with proposal info
    const enrichedRounds = irvResult.rounds.map((round) => {
      const enrichedTally = {};
      for (const [propId, count] of Object.entries(round.tally)) {
        enrichedTally[propId] = {
          count,
          percentage: round.percentages[propId],
          proposal: proposalMap[propId] || { _id: propId }
        };
      }
      return {
        ...round,
        tally: enrichedTally,
        eliminatedProposal: round.eliminated ? proposalMap[round.eliminated] || null : null
      };
    });

    return {
      votingMethod: 'ranked_choice',
      totalBallots: activeBallots.length,
      winner: irvResult.winner ? proposalMap[irvResult.winner] || { _id: irvResult.winner } : null,
      rounds: enrichedRounds,
      eliminatedOrder: irvResult.eliminatedOrder.map((id) => proposalMap[id] || { _id: id }),
      summary: irvResult.summary
    };
  }

  // ── 6. FINALIZE VOTING (official/admin) ──────────────────────────────────────

  /**
   * Lock voting, transition to tallying, compute final tally, and save snapshot to Report
   */
  async finalizeVoting(cycleId, adminUser) {
    const cycle = await BudgetCycle.findById(cycleId);
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    if (['funded', 'implementation', 'closed'].includes(cycle.status)) {
      throw ApiError.badRequest(`Cannot finalize cycle. Current status is already '${cycle.status}'.`);
    }

    // Set status to tallying
    cycle.status = 'tallying';
    await cycle.save();

    // Compute final tally snapshot
    const finalTally = await this.getResults(cycleId, adminUser);

    // Save snapshot to Report collection
    const report = await Report.create({
      cycle: cycleId,
      type: 'voting_tally',
      data: finalTally,
      summary: `Final voting tally snapshot for cycle "${cycle.title}" (${cycle.votingMethod}). Total ballots cast: ${finalTally.totalBallots}.`,
      isPublished: true,
      publishedAt: new Date(),
      generatedBy: adminUser._id
    });

    // Write audit log
    await AuditLog.create({
      actor: adminUser._id,
      action: 'VOTING_FINALIZED',
      entity: 'BudgetCycle',
      entityId: cycle._id,
      after: {
        status: 'tallying',
        reportId: report._id,
        totalBallots: finalTally.totalBallots
      }
    });

    return {
      cycle,
      tally: finalTally,
      report
    };
  }

  // ── 7. TURNOUT (public count & percent) ─────────────────────────────────────

  /**
   * Public turnout statistics
   */
  async getTurnout(cycleId) {
    const cycle = await BudgetCycle.findById(cycleId).select('_id title status votingConfig.requireIdentityVerification').lean();
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');

    const [turnoutCount, eligibleVotersCount] = await Promise.all([
      cycle.votingConfig?.requireIdentityVerification
        ? VoteParticipation.countDocuments({ cycle: cycleId })
        : Ballot.countDocuments({ cycle: cycleId, status: 'active' }),
      User.countDocuments({ isResidencyVerified: true, status: 'active' })
    ]);

    const turnoutPercent =
      eligibleVotersCount > 0
        ? Number(((turnoutCount / eligibleVotersCount) * 100).toFixed(2))
        : 0;

    return {
      cycleId,
      cycleTitle: cycle.title,
      cycleStatus: cycle.status,
      turnoutCount,
      eligibleVotersCount,
      turnoutPercent
    };
  }

  async getAreaTurnout(cycleId, voterUser) {
    const cycle = await BudgetCycle.findById(cycleId).select('_id title status votingConfig.requireIdentityVerification').lean();
    if (!cycle) throw ApiError.notFound('Budget cycle not found.');
    const user = await User.findById(voterUser._id).select('address.area').lean();
    const area = user?.address?.area?.trim();
    if (!area) throw ApiError.badRequest('Add your area to your profile to view local participation.');

    const eligibleResidents = await User.find({
      isResidencyVerified: true,
      status: 'active',
      'address.area': area
    }).select('_id').lean();

    // Avoid publishing participation counts for very small neighborhoods.
    if (eligibleResidents.length < 5) {
      return { cycleId, cycleTitle: cycle.title, area, suppressed: true, eligibleResidents: null, turnoutCount: null, turnoutPercent: null };
    }
    const residentIds = eligibleResidents.map((resident) => resident._id);
    const turnoutCount = cycle.votingConfig?.requireIdentityVerification
      ? await VoteParticipation.countDocuments({ cycle: cycleId, voter: { $in: residentIds } })
      : await Ballot.countDocuments({ cycle: cycleId, voter: { $in: residentIds }, status: 'active' });
    return {
      cycleId,
      cycleTitle: cycle.title,
      area,
      suppressed: false,
      eligibleResidents: eligibleResidents.length,
      turnoutCount,
      turnoutPercent: Number(((turnoutCount / eligibleResidents.length) * 100).toFixed(1))
    };
  }

  // ── 8. VERIFY RECEIPT ───────────────────────────────────────────────────────

  /**
   * Verify ballot inclusion via receipt hash without exposing voter identity or vote content
   */
  async verifyReceipt(cycleId, payload) {
    const { receiptHash, secret, timestamp } = payload;

    const ballot = await Ballot.findOne({
      cycle: cycleId,
      receiptHash
    }).select('_id status castAt').lean();

    if (!ballot) {
      return {
        verified: false,
        message: 'No ballot found matching this receipt hash for this budget cycle.'
      };
    }

    if (ballot.status !== 'active') {
      return {
        verified: false,
        status: ballot.status,
        message: `Ballot matching receipt was found, but its status is '${ballot.status}'.`
      };
    }

    // Optional cryptographic verification if secret and timestamp provided
    let cryptographicCheck = null;
    if (secret && timestamp) {
      const computed = generateReceiptHash(ballot._id, secret, timestamp);
      cryptographicCheck = computed === receiptHash;
    }

    return {
      verified: true,
      status: ballot.status,
      castAt: ballot.castAt,
      cycleId,
      ...(cryptographicCheck !== null && { cryptographicCheck })
    };
  }

  // ── Socket.IO Real-time Helper ──────────────────────────────────────────────

  /**
   * Emits turnout:update to room cycle:{cycleId}
   */
  async emitTurnoutUpdate(cycleId) {
    try {
      const io = getIO();
      const stats = await this.getTurnout(cycleId);
      io.to(`cycle:${cycleId}`).emit('turnout:update', stats);
      io.emit('turnout:update', stats);
    } catch {
      // Gracefully ignore if Socket.IO not available in unit test environments
    }
  }

  /**
   * Strips voter identity from ballot object when returning to client
   */
  sanitizeBallot(ballot) {
    if (!ballot) return null;
    const doc = typeof ballot.toObject === 'function' ? ballot.toObject() : { ...ballot };
    delete doc.voter;
    return doc;
  }
}

export const voteService = new VoteService();
