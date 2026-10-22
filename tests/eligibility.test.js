import request from 'supertest';
import path from 'node:path';
import fs from 'node:fs';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User, ResidencyVerification, AuditLog, Notification } from '../src/models/index.js';
import { generateAccessToken } from '../src/utils/token.js';
import { checkExpiredResidencies } from '../src/jobs/residencyExpiry.job.js';

describe('Phase 4: Residency Eligibility Module Suite', () => {
  let citizenUser;
  let citizenToken;
  let officialUser;
  let officialToken;
  let testVerificationId;
  const samplePdfPath = path.resolve('uploads', 'test_sample.pdf');

  beforeAll(async () => {
    await connectDB();

    // Create a dummy PDF test file
    if (!fs.existsSync(samplePdfPath)) {
      fs.writeFileSync(samplePdfPath, '%PDF-1.4 test dummy pdf content for municipal eligibility');
    }

    // Create test citizen
    await User.deleteOne({ email: 'eligibility_citizen@example.org' });
    citizenUser = await User.create({
      name: 'Eligible Citizen',
      email: 'eligibility_citizen@example.org',
      password: 'Password123!',
      role: 'citizen',
      isResidencyVerified: false,
      address: {
        line1: '123 Initial Way',
        ward: 'Ward 1',
        area: 'Downtown'
      }
    });
    citizenToken = generateAccessToken(citizenUser);

    // Create test official
    await User.deleteOne({ email: 'eligibility_official@example.org' });
    officialUser = await User.create({
      name: 'Official Reviewer',
      email: 'eligibility_official@example.org',
      password: 'Password123!',
      role: 'official',
      isResidencyVerified: true
    });
    officialToken = generateAccessToken(officialUser);
  });

  afterAll(async () => {
    if (fs.existsSync(samplePdfPath)) {
      fs.unlinkSync(samplePdfPath);
    }
    await disconnectDB();
  });

  describe('1. Document Upload & Submission (POST /api/v1/eligibility)', () => {
    it('should successfully submit residency proof with valid PDF and address', async () => {
      const res = await request(app)
        .post('/api/v1/eligibility')
        .set('Authorization', `Bearer ${citizenToken}`)
        .field('documentType', 'utility_bill')
        .field(
          'address',
          JSON.stringify({
            line1: '789 Verified Blvd',
            ward: 'Ward 3',
            area: 'East Hills',
            city: 'Metropolis',
            postalCode: '10003'
          })
        )
        .attach('document', samplePdfPath);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('pending');
      expect(res.body.data.documentType).toBe('utility_bill');
      expect(res.body.data.addressSubmitted.line1).toBe('789 Verified Blvd');

      testVerificationId = res.body.data._id;
    });

    it('should reject a duplicate submission when a request is already pending', async () => {
      const res = await request(app)
        .post('/api/v1/eligibility')
        .set('Authorization', `Bearer ${citizenToken}`)
        .field('documentType', 'id_card')
        .field(
          'address',
          JSON.stringify({
            line1: '789 Verified Blvd',
            ward: 'Ward 3',
            area: 'East Hills'
          })
        )
        .attach('document', samplePdfPath);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already have an eligibility verification request pending');
    });

    it('should reject unauthorized role submission (e.g. Official trying to submit as citizen)', async () => {
      const res = await request(app)
        .post('/api/v1/eligibility')
        .set('Authorization', `Bearer ${officialToken}`)
        .field('documentType', 'utility_bill')
        .field('address', JSON.stringify({ line1: 'X', ward: 'W', area: 'A' }))
        .attach('document', samplePdfPath);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. Current Eligibility Status (GET /api/v1/eligibility/me)', () => {
    it('should return pending verification status for citizen', async () => {
      const res = await request(app)
        .get('/api/v1/eligibility/me')
        .set('Authorization', `Bearer ${citizenToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isResidencyVerified).toBe(false);
      expect(res.body.data.latestVerification.status).toBe('pending');
      expect(res.body.data.latestVerification._id).toBe(testVerificationId);
    });
  });

  describe('3. Official Request Listing & Access (GET /api/v1/eligibility)', () => {
    it('should forbid citizen from listing all verification requests', async () => {
      const res = await request(app)
        .get('/api/v1/eligibility')
        .set('Authorization', `Bearer ${citizenToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should allow official to list verification requests with pagination', async () => {
      const res = await request(app)
        .get('/api/v1/eligibility?status=pending&limit=10')
        .set('Authorization', `Bearer ${officialToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.meta).toHaveProperty('total');
      expect(res.body.meta).toHaveProperty('totalPages');
    });

    it('should fetch single request details by ID', async () => {
      const res = await request(app)
        .get(`/api/v1/eligibility/${testVerificationId}`)
        .set('Authorization', `Bearer ${officialToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data._id).toBe(testVerificationId);
      expect(res.body.data).toHaveProperty('documentDownloadUrl');
    });
  });

  describe('4. Official Decision (PATCH /api/v1/eligibility/:id/decision)', () => {
    it('should reject decision with invalid status (must be approved or rejected)', async () => {
      const res = await request(app)
        .patch(`/api/v1/eligibility/${testVerificationId}/decision`)
        .set('Authorization', `Bearer ${officialToken}`)
        .send({ decision: 'maybe', note: 'Not sure' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should approve residency verification, update citizen status, and record audit log', async () => {
      const res = await request(app)
        .patch(`/api/v1/eligibility/${testVerificationId}/decision`)
        .set('Authorization', `Bearer ${officialToken}`)
        .send({
          decision: 'approved',
          note: 'Utility bill matches public records.'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('approved');
      expect(res.body.data.expiresAt).toBeDefined();

      // Check User updated
      const updatedCitizen = await User.findById(citizenUser._id);
      expect(updatedCitizen.isResidencyVerified).toBe(true);
      expect(updatedCitizen.address.area).toBe('East Hills');

      // Check AuditLog recorded
      const audit = await AuditLog.findOne({
        action: 'RESIDENCY_VERIFICATION_DECISION',
        entityId: testVerificationId
      });
      expect(audit).not.toBeNull();
      expect(audit.after.status).toBe('approved');

      // Check Notification created
      const notif = await Notification.findOne({
        user: citizenUser._id,
        type: 'residency_approved'
      });
      expect(notif).not.toBeNull();
    });

    it('should reject trying to re-decide an already approved/rejected request', async () => {
      const res = await request(app)
        .patch(`/api/v1/eligibility/${testVerificationId}/decision`)
        .set('Authorization', `Bearer ${officialToken}`)
        .send({ decision: 'rejected', note: 'Changed mind' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already been resolved');
    });
  });

  describe('5. Automated Cron Expiry (checkExpiredResidencies)', () => {
    it('should expire approved verifications that passed their expiry date and flip user flag to false', async () => {
      const email = `expiring_${Date.now()}@example.org`;
      // Create user with already-expired verification
      const expiringCitizen = await User.create({
        name: 'Expiring Citizen',
        email,
        password: 'Password123!',
        role: 'citizen',
        isResidencyVerified: true
      });

      const expiredRecord = await ResidencyVerification.create({
        user: expiringCitizen._id,
        documentType: 'lease',
        documentUrl: 'dummy.pdf',
        addressSubmitted: { line1: 'Old St', ward: 'Ward 2', area: 'Downtown' },
        status: 'approved',
        expiresAt: new Date(Date.now() - 1000) // 1 second in the past
      });

      const { processedCount, affectedUserIds } = await checkExpiredResidencies();
      expect(processedCount).toBeGreaterThanOrEqual(1);
      expect(affectedUserIds).toContain(expiringCitizen._id.toString());

      // Verify record is marked expired
      const reloadedRecord = await ResidencyVerification.findById(expiredRecord._id);
      expect(reloadedRecord.status).toBe('expired');

      // Verify user's isResidencyVerified is flipped to false
      const reloadedUser = await User.findById(expiringCitizen._id);
      expect(reloadedUser.isResidencyVerified).toBe(false);
    });
  });
});
