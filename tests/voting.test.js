import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import {
  User,
  BudgetCycle,
  Category,
  Proposal,
  Shortlist,
  Ballot,
  Report,
  AuditLog
} from '../src/models/index.js';
import { generateAccessToken } from '../src/utils/token.js';

describe('Phase 9: Voting Engine Integration Suite', () => {
  let verifiedCitizen1;
  let verifiedCitizen2;
  let unverifiedCitizen;
  let adminUser;
  let officialUser;

  let tokenCitizen1;
  let tokenCitizen2;
  let tokenUnverified;
  let tokenAdmin;
  let tokenOfficial;

  let weightedCycle;
  let rankedCycle;
  let closedCycle;
  let category;

  let proposal1;
  let proposal2;
  let proposal3;
  let unshortlistedProposal;

  beforeAll(async () => {
    await connectDB();

    // Clean up test data
    await Promise.all([
      User.deleteMany({ email: /@test-voting-phase9\.org$/ }),
      BudgetCycle.deleteMany({ title: /Phase 9/ }),
      Proposal.deleteMany({ title: /Phase 9/ }),
      Category.deleteMany({ slug: 'phase-9-parks' }),
      Shortlist.deleteMany({}),
      Ballot.deleteMany({}),
      Report.deleteMany({}),
      AuditLog.deleteMany({ action: /BALLOT_|VOTING_/ })
    ]);

    // Create users
    verifiedCitizen1 = await User.create({
      name: 'Verified Citizen One',
      email: 'citizen1@test-voting-phase9.org',
      password: 'Password123!',
      role: 'citizen',
      isResidencyVerified: true,
      status: 'active'
    });
    tokenCitizen1 = generateAccessToken(verifiedCitizen1);

    verifiedCitizen2 = await User.create({
      name: 'Verified Citizen Two',
      email: 'citizen2@test-voting-phase9.org',
      password: 'Password123!',
      role: 'citizen',
      isResidencyVerified: true,
      status: 'active'
    });
    tokenCitizen2 = generateAccessToken(verifiedCitizen2);

    unverifiedCitizen = await User.create({
      name: 'Unverified Citizen',
      email: 'unverified@test-voting-phase9.org',
      password: 'Password123!',
      role: 'citizen',
      isResidencyVerified: false,
      status: 'active'
    });
    tokenUnverified = generateAccessToken(unverifiedCitizen);

    adminUser = await User.create({
      name: 'Admin Moderator',
      email: 'admin@test-voting-phase9.org',
      password: 'Password123!',
      role: 'admin',
      status: 'active'
    });
    tokenAdmin = generateAccessToken(adminUser);

    officialUser = await User.create({
      name: 'Official Reviewer',
      email: 'official@test-voting-phase9.org',
      password: 'Password123!',
      role: 'official',
      status: 'active'
    });
    tokenOfficial = generateAccessToken(officialUser);

    category = await Category.create({
      name: 'Phase 9 Parks',
      slug: 'phase-9-parks'
    });

    const now = new Date();

    // 1. Weighted Budget Cycle in 'voting' status
    weightedCycle = await BudgetCycle.create({
      title: 'Phase 9 Weighted Voting Cycle',
      fiscalYear: 'FY2026',
      totalBudget: 1000000,
      proposalWindow: { start: new Date(now.getTime() - 200000), end: new Date(now.getTime() - 100000) },
      reviewWindow: { start: new Date(now.getTime() - 100000), end: new Date(now.getTime() - 50000) },
      votingWindow: { start: new Date(now.getTime() - 50000), end: new Date(now.getTime() + 100000) },
      status: 'voting',
      votingMethod: 'weighted',
      votingConfig: { pointsPerVoter: 100, minCostPerProposal: 1000, maxCostPerProposal: 500000 },
      createdBy: adminUser._id
    });

    // 2. Ranked-Choice Budget Cycle in 'voting' status
    rankedCycle = await BudgetCycle.create({
      title: 'Phase 9 Ranked-Choice Voting Cycle',
      fiscalYear: 'FY2026',
      totalBudget: 1000000,
      proposalWindow: { start: new Date(now.getTime() - 200000), end: new Date(now.getTime() - 100000) },
      reviewWindow: { start: new Date(now.getTime() - 100000), end: new Date(now.getTime() - 50000) },
      votingWindow: { start: new Date(now.getTime() - 50000), end: new Date(now.getTime() + 100000) },
      status: 'voting',
      votingMethod: 'ranked_choice',
      votingConfig: { maxRankedChoices: 3, pointsPerVoter: 100 },
      createdBy: adminUser._id
    });

    // 3. Cycle with closed voting window
    closedCycle = await BudgetCycle.create({
      title: 'Phase 9 Closed Cycle',
      fiscalYear: 'FY2025',
      totalBudget: 500000,
      proposalWindow: { start: new Date(now.getTime() - 200000), end: new Date(now.getTime() - 100000) },
      reviewWindow: { start: new Date(now.getTime() - 100000), end: new Date(now.getTime() - 50000) },
      votingWindow: { start: new Date(now.getTime() - 50000), end: new Date(now.getTime() - 10000) },
      status: 'review',
      votingMethod: 'weighted',
      createdBy: adminUser._id
    });

    // Create Proposals
    proposal1 = await Proposal.create({
      cycle: weightedCycle._id,
      author: verifiedCitizen1._id,
      title: 'Phase 9 Playground Upgrade',
      description: 'Upgrade the park playground equipment.',
      category: category._id,
      estimatedCost: 40000,
      status: 'shortlisted'
    });

    proposal2 = await Proposal.create({
      cycle: weightedCycle._id,
      author: verifiedCitizen2._id,
      title: 'Phase 9 Solar Streetlights',
      description: 'Install eco-friendly solar streetlights.',
      category: category._id,
      estimatedCost: 60000,
      status: 'shortlisted'
    });

    proposal3 = await Proposal.create({
      cycle: weightedCycle._id,
      author: verifiedCitizen1._id,
      title: 'Phase 9 Community Garden',
      description: 'Create a local organic community garden.',
      category: category._id,
      estimatedCost: 25000,
      status: 'shortlisted'
    });

    unshortlistedProposal = await Proposal.create({
      cycle: weightedCycle._id,
      author: verifiedCitizen1._id,
      title: 'Phase 9 Unapproved Proposal',
      description: 'Not on ballot.',
      category: category._id,
      estimatedCost: 10000,
      status: 'under_review'
    });

    // Shortlist proposals on the ballot for weighted cycle
    await Shortlist.create([
      { cycle: weightedCycle._id, proposal: proposal1._id, order: 1, addedBy: adminUser._id, ballotVisible: true },
      { cycle: weightedCycle._id, proposal: proposal2._id, order: 2, addedBy: adminUser._id, ballotVisible: true },
      { cycle: weightedCycle._id, proposal: proposal3._id, order: 3, addedBy: adminUser._id, ballotVisible: true }
    ]);

    // Shortlist proposals on the ballot for ranked cycle
    await Shortlist.create([
      { cycle: rankedCycle._id, proposal: proposal1._id, order: 1, addedBy: adminUser._id, ballotVisible: true },
      { cycle: rankedCycle._id, proposal: proposal2._id, order: 2, addedBy: adminUser._id, ballotVisible: true },
      { cycle: rankedCycle._id, proposal: proposal3._id, order: 3, addedBy: adminUser._id, ballotVisible: true }
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      User.deleteMany({ email: /@test-voting-phase9\.org$/ }),
      BudgetCycle.deleteMany({ title: /Phase 9/ }),
      Proposal.deleteMany({ title: /Phase 9/ }),
      Category.deleteMany({ slug: 'phase-9-parks' }),
      Shortlist.deleteMany({}),
      Ballot.deleteMany({}),
      Report.deleteMany({}),
      AuditLog.deleteMany({ action: /BALLOT_|VOTING_/ })
    ]);
    await disconnectDB();
  });

  let savedReceiptHash = '';
  let savedSecret = '';

  // ── 1. POST /votes/:cycleId (Weighted Ballot) ──────────────────────────────

  describe('1. POST /votes/:cycleId (Weighted Voting)', () => {
    it('should reject unverified residents from voting', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${weightedCycle._id}`)
        .set('Authorization', `Bearer ${tokenUnverified}`)
        .send({
          allocations: [
            { proposal: proposal1._id, points: 60 },
            { proposal: proposal2._id, points: 40 }
          ]
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('Verified municipal residency is required');
    });

    it('should reject voting if cycle status is not voting', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${closedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`)
        .send({
          allocations: [
            { proposal: proposal1._id, points: 100 }
          ]
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Voting is not currently open');
    });

    it('should reject allocations referencing unlisted proposals', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${weightedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`)
        .send({
          allocations: [
            { proposal: unshortlistedProposal._id, points: 100 }
          ]
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('is not on the ballot');
    });

    it('should reject allocations that do not equal exact pointsPerVoter', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${weightedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`)
        .send({
          allocations: [
            { proposal: proposal1._id, points: 60 },
            { proposal: proposal2._id, points: 30 } // Sum = 90 !== 100
          ]
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('must distribute exactly 100 points');
    });

    it('should successfully cast a weighted ballot and return receipt', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${weightedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`)
        .send({
          allocations: [
            { proposal: proposal1._id, points: 70 },
            { proposal: proposal2._id, points: 30 }
          ]
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('ballot');
      expect(res.body.data).toHaveProperty('receipt');

      // Receipt contains hash and secret
      expect(res.body.data.receipt).toHaveProperty('receiptHash');
      expect(res.body.data.receipt).toHaveProperty('secret');
      expect(res.body.data.receipt).toHaveProperty('castAt');

      savedReceiptHash = res.body.data.receipt.receiptHash;
      savedSecret = res.body.data.receipt.secret;

      // Voter identity is NOT exposed in the ballot object returned to client
      expect(res.body.data.ballot.voter).toBeUndefined();
    });

    it('should reject duplicate vote by same user in same cycle', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${weightedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`)
        .send({
          allocations: [
            { proposal: proposal1._id, points: 50 },
            { proposal: proposal2._id, points: 50 }
          ]
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toContain('already cast a ballot');
    });
  });

  // ── 2. POST /votes/:cycleId (Ranked-Choice Ballot) ──────────────────────────

  describe('2. POST /votes/:cycleId (Ranked-Choice Voting)', () => {
    it('should reject non-contiguous ranks', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${rankedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`)
        .send({
          rankings: [
            { proposal: proposal1._id, rank: 1 },
            { proposal: proposal2._id, rank: 3 } // Gap: skipped rank 2
          ]
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('contiguous integers starting from 1 with no gaps');
    });

    it('should reject duplicate proposals in rankings', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${rankedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`)
        .send({
          rankings: [
            { proposal: proposal1._id, rank: 1 },
            { proposal: proposal1._id, rank: 2 } // Duplicate proposal
          ]
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Duplicate ranking');
    });

    it('should successfully cast a ranked-choice ballot', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${rankedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`)
        .send({
          rankings: [
            { proposal: proposal1._id, rank: 1 },
            { proposal: proposal2._id, rank: 2 },
            { proposal: proposal3._id, rank: 3 }
          ]
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.receipt).toHaveProperty('receiptHash');
    });
  });

  // ── 3. PUT /votes/:cycleId (Update Ballot) ──────────────────────────────────

  describe('3. PUT /votes/:cycleId (Update Ballot)', () => {
    it('should update ballot and log audit trail without revealing vote contents', async () => {
      const res = await request(app)
        .put(`/api/v1/votes/${weightedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`)
        .send({
          allocations: [
            { proposal: proposal1._id, points: 50 },
            { proposal: proposal2._id, points: 50 }
          ]
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.receipt).toHaveProperty('receiptHash');

      savedReceiptHash = res.body.data.receipt.receiptHash;
      savedSecret = res.body.data.receipt.secret;

      // Verify audit log exists but does NOT contain choices/allocations
      const auditLog = await AuditLog.findOne({
        actor: verifiedCitizen1._id,
        action: 'BALLOT_UPDATED'
      });
      expect(auditLog).toBeDefined();
      expect(auditLog.after.allocations).toBeUndefined();
      expect(auditLog.after.rankings).toBeUndefined();
    });
  });

  // ── 4. GET /votes/:cycleId/my-status ────────────────────────────────────────

  describe('4. GET /votes/:cycleId/my-status', () => {
    it('should return voter status and receipt', async () => {
      const res = await request(app)
        .get(`/api/v1/votes/${weightedCycle._id}/my-status`)
        .set('Authorization', `Bearer ${tokenCitizen1}`);

      expect(res.status).toBe(200);
      expect(res.body.data.hasVoted).toBe(true);
      expect(res.body.data.status).toBe('active');
      expect(res.body.data.receiptHash).toBe(savedReceiptHash);
      expect(res.body.data.ballot).toBeDefined();
    });

    it('should return hasVoted: false for a user who has not voted', async () => {
      const res = await request(app)
        .get(`/api/v1/votes/${weightedCycle._id}/my-status`)
        .set('Authorization', `Bearer ${tokenCitizen2}`);

      expect(res.status).toBe(200);
      expect(res.body.data.hasVoted).toBe(false);
      expect(res.body.data.ballot).toBeNull();
    });
  });

  // ── 5. GET /votes/:cycleId/turnout ──────────────────────────────────────────

  describe('5. GET /votes/:cycleId/turnout (Public)', () => {
    it('should return turnout count and percentage without requiring authentication', async () => {
      const res = await request(app)
        .get(`/api/v1/votes/${weightedCycle._id}/turnout`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('turnoutCount');
      expect(res.body.data).toHaveProperty('eligibleVotersCount');
      expect(res.body.data).toHaveProperty('turnoutPercent');
      expect(res.body.data.turnoutCount).toBe(1);
    });
  });

  // ── 6. POST /votes/:cycleId/verify-receipt ──────────────────────────────────

  describe('6. POST /votes/:cycleId/verify-receipt', () => {
    it('should verify an active ballot inclusion via receipt hash', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${weightedCycle._id}/verify-receipt`)
        .send({
          receiptHash: savedReceiptHash
        });

      expect(res.status).toBe(200);
      expect(res.body.data.verified).toBe(true);
      expect(res.body.data.status).toBe('active');
      expect(res.body.data.cycleId).toBe(weightedCycle._id.toString());
      expect(res.body.data.voter).toBeUndefined();
    });

    it('should return verified: false for an unknown receipt hash', async () => {
      const fakeHash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
      const res = await request(app)
        .post(`/api/v1/votes/${weightedCycle._id}/verify-receipt`)
        .send({
          receiptHash: fakeHash
        });

      expect(res.status).toBe(200);
      expect(res.body.data.verified).toBe(false);
    });
  });

  // ── 7. Privacy: Results Hidden during Voting ────────────────────────────────

  describe('7. Results Privacy: GET /votes/:cycleId/results', () => {
    it('should reject public/citizens from viewing results while voting is open', async () => {
      const res = await request(app)
        .get(`/api/v1/votes/${weightedCycle._id}/results`)
        .set('Authorization', `Bearer ${tokenCitizen1}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toContain('secret while voting is in progress');
    });

    it('should permit officials/admins to view results during voting', async () => {
      const res = await request(app)
        .get(`/api/v1/votes/${weightedCycle._id}/results`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(res.status).toBe(200);
      expect(res.body.data.votingMethod).toBe('weighted');
      expect(res.body.data.proposals).toBeDefined();
    });
  });

  // ── 8. Finalize Voting (POST /votes/:cycleId/finalize) ──────────────────────

  describe('8. POST /votes/:cycleId/finalize (Official/Admin)', () => {
    it('should reject non-official/non-admin users from finalizing voting', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${weightedCycle._id}/finalize`)
        .set('Authorization', `Bearer ${tokenCitizen1}`);

      expect(res.status).toBe(403);
    });

    it('should finalize voting, transition status to tallying, and save snapshot report', async () => {
      const res = await request(app)
        .post(`/api/v1/votes/${weightedCycle._id}/finalize`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.cycle.status).toBe('tallying');
      expect(res.body.data.report).toBeDefined();
      expect(res.body.data.report.type).toBe('voting_tally');

      // Verify report saved in database
      const savedReport = await Report.findOne({ cycle: weightedCycle._id, type: 'voting_tally' });
      expect(savedReport).toBeDefined();

      // Now citizens CAN view results because status is tallying!
      const resultsRes = await request(app)
        .get(`/api/v1/votes/${weightedCycle._id}/results`)
        .set('Authorization', `Bearer ${tokenCitizen1}`);

      expect(resultsRes.status).toBe(200);
      expect(resultsRes.body.data.votingMethod).toBe('weighted');
    });
  });

  // ── 9. Withdraw Ballot (DELETE /votes/:cycleId) ────────────────────────────

  describe('9. DELETE /votes/:cycleId (Withdraw Ballot)', () => {
    it('should allow voter to withdraw ballot in an open cycle', async () => {
      // In rankedCycle, citizen1 has an active ballot
      const res = await request(app)
        .delete(`/api/v1/votes/${rankedCycle._id}`)
        .set('Authorization', `Bearer ${tokenCitizen1}`);

      expect(res.status).toBe(200);
      expect(res.body.data.withdrawn).toBe(true);

      // Verify status is withdrawn
      const ballot = await Ballot.findOne({ cycle: rankedCycle._id, voter: verifiedCitizen1._id });
      expect(ballot.status).toBe('withdrawn');

      // Turnout in rankedCycle is now 0 active ballots
      const turnoutRes = await request(app).get(`/api/v1/votes/${rankedCycle._id}/turnout`);
      expect(turnoutRes.body.data.turnoutCount).toBe(0);
    });
  });
});
