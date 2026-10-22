import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import {
  User,
  BudgetCycle,
  Category,
  Proposal,
  Comment,
  CommentReport,
  AuditLog,
  SystemSetting
} from '../src/models/index.js';
import { generateAccessToken } from '../src/utils/token.js';

describe('Phase 8: Comments & Moderation Suite', () => {
  let verifiedCitizen;
  let unverifiedCitizen;
  let officialUser;
  let adminUser;
  let secondCitizen;

  let verifiedToken;
  let unverifiedToken;
  let officialToken;
  let adminToken;
  let secondToken;

  let cycle;
  let category;
  let approvedProposal;
  let draftProposal;

  beforeAll(async () => {
    await connectDB();

    // Clean up test collections
    await Promise.all([
      User.deleteMany({ email: /@test-phase8\.org$/ }),
      Proposal.deleteMany({ title: /Phase 8/ }),
      Comment.deleteMany({}),
      CommentReport.deleteMany({}),
      SystemSetting.deleteMany({ key: /comment_/ })
    ]);

    // Create system setting for report threshold = 2 for quick testing
    await SystemSetting.create({
      key: 'comment_report_threshold',
      value: 2,
      description: 'Threshold for auto-hiding comments'
    });

    // Create users
    verifiedCitizen = await User.create({
      name: 'Verified Citizen',
      email: 'verified_cit@test-phase8.org',
      password: 'Password123!',
      role: 'citizen',
      isResidencyVerified: true,
      status: 'active'
    });
    verifiedToken = generateAccessToken(verifiedCitizen);

    unverifiedCitizen = await User.create({
      name: 'Unverified Citizen',
      email: 'unverified_cit@test-phase8.org',
      password: 'Password123!',
      role: 'citizen',
      isResidencyVerified: false,
      status: 'active'
    });
    unverifiedToken = generateAccessToken(unverifiedCitizen);

    secondCitizen = await User.create({
      name: 'Second Citizen',
      email: 'second_cit@test-phase8.org',
      password: 'Password123!',
      role: 'citizen',
      isResidencyVerified: true,
      status: 'active'
    });
    secondToken = generateAccessToken(secondCitizen);

    officialUser = await User.create({
      name: 'Official Reviewer',
      email: 'official@test-phase8.org',
      password: 'Password123!',
      role: 'official',
      status: 'active'
    });
    officialToken = generateAccessToken(officialUser);

    adminUser = await User.create({
      name: 'Admin Moderator',
      email: 'admin@test-phase8.org',
      password: 'Password123!',
      role: 'admin',
      status: 'active'
    });
    adminToken = generateAccessToken(adminUser);

    // Create BudgetCycle
    const now = new Date();
    cycle = await BudgetCycle.create({
      title: 'Phase 8 Test Budget Cycle',
      fiscalYear: 'FY2026',
      totalBudget: 1000000,
      proposalWindow: { start: new Date(now.getTime() - 100000), end: new Date(now.getTime() + 100000) },
      reviewWindow: { start: new Date(now.getTime() - 50000), end: new Date(now.getTime() + 50000) },
      votingWindow: { start: new Date(now.getTime() + 60000), end: new Date(now.getTime() + 120000) },
      status: 'review',
      createdBy: adminUser._id
    });

    // Create Category
    category = await Category.create({
      name: 'Phase 8 Parks',
      slug: 'phase-8-parks'
    });

    // Create approved proposal
    approvedProposal = await Proposal.create({
      cycle: cycle._id,
      author: verifiedCitizen._id,
      title: 'Phase 8 Approved Park Upgrade',
      description: 'A wonderful project to upgrade the park.',
      category: category._id,
      estimatedCost: 50000,
      status: 'approved',
      commentsCount: 0
    });

    // Create draft proposal
    draftProposal = await Proposal.create({
      cycle: cycle._id,
      author: verifiedCitizen._id,
      title: 'Phase 8 Draft Proposal',
      description: 'Draft not ready for comments.',
      category: category._id,
      estimatedCost: 20000,
      status: 'draft',
      commentsCount: 0
    });
  });

  afterAll(async () => {
    await Promise.all([
      User.deleteMany({ email: /@test-phase8\.org$/ }),
      Proposal.deleteMany({ title: /Phase 8/ }),
      Comment.deleteMany({}),
      CommentReport.deleteMany({}),
      SystemSetting.deleteMany({ key: /comment_/ }),
      BudgetCycle.deleteMany({ title: /Phase 8/ }),
      Category.deleteMany({ slug: 'phase-8-parks' })
    ]);
    await disconnectDB();
  });

  let topLevelCommentId = '';
  let replyCommentId = '';
  let reportId = '';

  // ── 1. POST /proposals/:id/comments ─────────────────────────────────────────

  describe('1. POST /proposals/:id/comments', () => {
    it('should allow verified resident to post comment on approved proposal', async () => {
      const res = await request(app)
        .post(`/api/v1/proposals/${approvedProposal._id}/comments`)
        .set('Authorization', `Bearer ${verifiedToken}`)
        .send({ body: 'This is a fantastic community initiative!' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('_id');
      expect(res.body.data.body).toBe('This is a fantastic community initiative!');
      expect(res.body.data.author.name).toBe('Verified Citizen');

      topLevelCommentId = res.body.data._id;

      // Verify proposal.commentsCount incremented
      const updatedProp = await Proposal.findById(approvedProposal._id);
      expect(updatedProp.commentsCount).toBe(1);
    });

    it('should reject unverified residents from commenting', async () => {
      const res = await request(app)
        .post(`/api/v1/proposals/${approvedProposal._id}/comments`)
        .set('Authorization', `Bearer ${unverifiedToken}`)
        .send({ body: 'I want to comment but am not verified.' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should reject comments on proposals not in approved or shortlist stage', async () => {
      const res = await request(app)
        .post(`/api/v1/proposals/${draftProposal._id}/comments`)
        .set('Authorization', `Bearer ${verifiedToken}`)
        .send({ body: 'Commenting on draft should fail.' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('shortlist or approved');
    });

    it('should validate comment body length', async () => {
      const res = await request(app)
        .post(`/api/v1/proposals/${approvedProposal._id}/comments`)
        .set('Authorization', `Bearer ${verifiedToken}`)
        .send({ body: 'a' });

      expect(res.status).toBe(400);
    });
  });

  // ── 2. POST /comments/:id/replies ──────────────────────────────────────────

  describe('2. POST /comments/:id/replies', () => {
    it('should allow verified resident to reply to a top-level comment', async () => {
      const res = await request(app)
        .post(`/api/v1/comments/${topLevelCommentId}/replies`)
        .set('Authorization', `Bearer ${secondToken}`)
        .send({ body: 'I agree with this comment completely!' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.parent).toBe(topLevelCommentId);
      expect(res.body.data.author.name).toBe('Second Citizen');

      replyCommentId = res.body.data._id;

      // Verify proposal.commentsCount incremented again
      const updatedProp = await Proposal.findById(approvedProposal._id);
      expect(updatedProp.commentsCount).toBe(2);
    });

    it('should reject nested reply to a reply (only 1 nesting level allowed)', async () => {
      const res = await request(app)
        .post(`/api/v1/comments/${replyCommentId}/replies`)
        .set('Authorization', `Bearer ${verifiedToken}`)
        .send({ body: 'Trying to reply to a reply should fail.' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('one nesting level');
    });
  });

  // ── 3. PATCH /comments/:id (edit window) ───────────────────────────────────

  describe('3. PATCH /comments/:id', () => {
    it('should allow author to edit within 15 minutes and set editedAt', async () => {
      const res = await request(app)
        .patch(`/api/v1/comments/${topLevelCommentId}`)
        .set('Authorization', `Bearer ${verifiedToken}`)
        .send({ body: 'Updated comment content within the edit window.' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.body).toBe('Updated comment content within the edit window.');
      expect(res.body.data).toHaveProperty('editedAt');
      expect(new Date(res.body.data.editedAt)).toBeInstanceOf(Date);
    });

    it('should reject non-author from editing', async () => {
      const res = await request(app)
        .patch(`/api/v1/comments/${topLevelCommentId}`)
        .set('Authorization', `Bearer ${secondToken}`)
        .send({ body: 'Unauthorized edit attempt.' });

      expect(res.status).toBe(403);
    });
  });

  // ── 4. POST /comments/:id/like ─────────────────────────────────────────────

  describe('4. POST /comments/:id/like', () => {
    it('should toggle like on a comment', async () => {
      // Like
      const res1 = await request(app)
        .post(`/api/v1/comments/${topLevelCommentId}/like`)
        .set('Authorization', `Bearer ${secondToken}`);

      expect(res1.status).toBe(200);
      expect(res1.body.data.liked).toBe(true);
      expect(res1.body.data.likesCount).toBe(1);

      // Unlike
      const res2 = await request(app)
        .post(`/api/v1/comments/${topLevelCommentId}/like`)
        .set('Authorization', `Bearer ${secondToken}`);

      expect(res2.status).toBe(200);
      expect(res2.body.data.liked).toBe(false);
      expect(res2.body.data.likesCount).toBe(0);

      // Like again for sorting test
      await request(app)
        .post(`/api/v1/comments/${topLevelCommentId}/like`)
        .set('Authorization', `Bearer ${secondToken}`);
    });
  });

  // ── 5. GET /proposals/:id/comments ─────────────────────────────────────────

  describe('5. GET /proposals/:id/comments', () => {
    it('should return threaded comments with nested replies and likesCount', async () => {
      const res = await request(app)
        .get(`/api/v1/proposals/${approvedProposal._id}/comments?sort=most_liked`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);

      const top = res.body.data.find(c => c._id.toString() === topLevelCommentId);
      expect(top).toBeDefined();
      expect(top.likesCount).toBe(1);
      expect(Array.isArray(top.replies)).toBe(true);
      expect(top.replies.length).toBe(1);
      expect(top.replies[0]._id.toString()).toBe(replyCommentId);
    });
  });

  // ── 6. POST /comments/:id/report & auto-hide ───────────────────────────────

  describe('6. POST /comments/:id/report (auto-hide)', () => {
    it('should report a comment with reason', async () => {
      const res = await request(app)
        .post(`/api/v1/comments/${replyCommentId}/report`)
        .set('Authorization', `Bearer ${verifiedToken}`)
        .send({ reason: 'Spam or irrelevant reply.' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reported).toBe(true);
      expect(res.body.data.autoHidden).toBe(false);
    });

    it('should reject duplicate report from same user', async () => {
      const res = await request(app)
        .post(`/api/v1/comments/${replyCommentId}/report`)
        .set('Authorization', `Bearer ${verifiedToken}`)
        .send({ reason: 'Duplicate report attempt.' });

      expect(res.status).toBe(409);
    });

    it('should auto-hide comment when report threshold (2) is reached', async () => {
      // Second user reports it
      const res = await request(app)
        .post(`/api/v1/comments/${replyCommentId}/report`)
        .set('Authorization', `Bearer ${officialToken}`)
        .send({ reason: 'Second report reaching threshold.' });

      expect(res.status).toBe(200);
      expect(res.body.data.autoHidden).toBe(true);

      const comment = await Comment.findById(replyCommentId);
      expect(comment.status).toBe('hidden');
    });
  });

  // ── 7. Moderation Reports & Resolution ─────────────────────────────────────

  describe('7. Moderation: GET /comments/reports & PATCH /comments/reports/:id', () => {
    it('should allow official/admin to list open reports', async () => {
      const res = await request(app)
        .get('/api/v1/comments/reports')
        .set('Authorization', `Bearer ${officialToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);

      reportId = res.body.data[0]._id;
    });

    it('should reject regular citizens from accessing reports', async () => {
      const res = await request(app)
        .get('/api/v1/comments/reports')
        .set('Authorization', `Bearer ${verifiedToken}`);

      expect(res.status).toBe(403);
    });

    it('should dismiss report and restore comment to visible', async () => {
      const res = await request(app)
        .patch(`/api/v1/comments/reports/${reportId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'dismissed' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('dismissed');

      // Verify comment restored to visible
      const comment = await Comment.findById(replyCommentId);
      expect(comment.status).toBe('visible');

      // Verify audit log created
      const audit = await AuditLog.findOne({ entityId: reportId });
      expect(audit).toBeDefined();
    });
  });

  // ── 8. DELETE /comments/:id (author & moderator) ───────────────────────────

  describe('8. DELETE /comments/:id', () => {
    it('should soft-delete top-level comment that has replies to preserve thread', async () => {
      const res = await request(app)
        .delete(`/api/v1/comments/${topLevelCommentId}`)
        .set('Authorization', `Bearer ${verifiedToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.softDeleted).toBe(true);

      const comment = await Comment.findById(topLevelCommentId);
      expect(comment.status).toBe('removed');
      expect(comment.body).toContain('[This comment has been removed]');

      // Proposal commentsCount decremented
      const prop = await Proposal.findById(approvedProposal._id);
      expect(prop.commentsCount).toBe(1);
    });

    it('should hard-delete leaf reply comment when deleted by author', async () => {
      const res = await request(app)
        .delete(`/api/v1/comments/${replyCommentId}`)
        .set('Authorization', `Bearer ${secondToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.softDeleted).toBe(false);

      const comment = await Comment.findById(replyCommentId);
      expect(comment).toBeNull();

      // Proposal commentsCount decremented to 0
      const prop = await Proposal.findById(approvedProposal._id);
      expect(prop.commentsCount).toBe(0);
    });
  });
});
