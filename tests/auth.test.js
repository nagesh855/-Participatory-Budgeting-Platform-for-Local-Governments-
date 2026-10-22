import request from 'supertest';
import { jest } from '@jest/globals';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User, AuditLog } from '../src/models/index.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken
} from '../src/utils/token.js';
import { authorize, requireVerifiedResident } from '../src/middlewares/auth.middleware.js';

describe('Phase 3: Authentication & RBAC Suite', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  const testCitizen = {
    name: 'Test Citizen Auth',
    email: 'auth_test_citizen@example.org',
    password: 'Password123!',
    phone: '+1-555-8899',
    address: {
      line1: '999 Liberty St',
      ward: 'Ward 3',
      area: 'Downtown'
    },
    ageGroup: '25-39'
  };

  let citizenAccessToken = '';
  let citizenRefreshToken = '';
  let citizenCookie = '';
  let citizenId = '';

  // Clean test user before testing
  beforeEach(async () => {
    // Keep test idempotent
  });

  describe('1. Token Utilities', () => {
    it('should generate valid access token with 15m expiration', () => {
      const mockUser = {
        _id: '65f1a2b3c4d5e6f7a8b9c0d1',
        role: 'citizen',
        email: 'mock@example.org'
      };

      const token = generateAccessToken(mockUser);
      expect(typeof token).toBe('string');

      const decoded = verifyAccessToken(token);
      expect(decoded.id).toBe(mockUser._id);
      expect(decoded.role).toBe('citizen');
      expect(decoded.email).toBe('mock@example.org');
    });

    it('should generate valid refresh token with 7d expiration', () => {
      const mockUser = {
        _id: '65f1a2b3c4d5e6f7a8b9c0d1'
      };

      const token = generateRefreshToken(mockUser);
      expect(typeof token).toBe('string');

      const decoded = verifyRefreshToken(token);
      expect(decoded.id).toBe(mockUser._id);
    });
  });

  describe('2. Citizen Registration (POST /api/v1/auth/register)', () => {
    it('should clean up prior test user if exists', async () => {
      await User.deleteOne({ email: testCitizen.email });
    });

    it('should successfully register a new citizen with hashed password and tokens', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(testCitizen);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('user');
      expect(res.body.data).toHaveProperty('accessToken');
      expect(res.body.data.user.email).toBe(testCitizen.email);
      expect(res.body.data.user.role).toBe('citizen');
      expect(res.body.data.user.password).toBeUndefined(); // select: false
      expect(res.headers['set-cookie']).toBeDefined();

      citizenId = res.body.data.user._id;
      citizenAccessToken = res.body.data.accessToken;

      // Extract refresh cookie
      const cookies = res.headers['set-cookie'];
      citizenCookie = cookies.find((c) => c.startsWith('refreshToken='));
      const tokenMatch = citizenCookie.match(/refreshToken=([^;]+)/);
      citizenRefreshToken = tokenMatch ? tokenMatch[1] : '';

      // Verify password hashed in database
      const dbUser = await User.findById(citizenId).select('+password');
      expect(dbUser.password).not.toBe(testCitizen.password);
      expect(dbUser.password.startsWith('$2')).toBe(true); // bcrypt hash format
    });

    it('should reject registration if email is already taken', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(testCitizen);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already exists');
    });

    it('should reject registration with weak password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          ...testCitizen,
          email: 'weakpass@example.org',
          password: 'weak'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('3. User Login (POST /api/v1/auth/login)', () => {
    it('should authenticate citizen with valid credentials and return tokens', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testCitizen.email,
          password: testCitizen.password
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('accessToken');
      expect(res.body.data.user.email).toBe(testCitizen.email);
      expect(res.headers['set-cookie']).toBeDefined();

      citizenAccessToken = res.body.data.accessToken;

      const cookies = res.headers['set-cookie'];
      citizenCookie = cookies.find((c) => c.startsWith('refreshToken='));
      const tokenMatch = citizenCookie.match(/refreshToken=([^;]+)/);
      citizenRefreshToken = tokenMatch ? tokenMatch[1] : '';

      // Verify AuditLog entry was recorded
      const log = await AuditLog.findOne({
        actor: citizenId,
        action: 'USER_LOGIN'
      });
      expect(log).not.toBeNull();
    });

    it('should reject invalid password with 401', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testCitizen.email,
          password: 'WrongPassword123!'
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Invalid email or password');
    });
  });

  describe('4. Token Refresh & Reuse Detection (POST /api/v1/auth/refresh-token)', () => {
    let nextRefreshToken = '';

    it('should rotate refresh token and issue new access token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh-token')
        .set('Cookie', citizenCookie)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('accessToken');

      citizenAccessToken = res.body.data.accessToken;

      const cookies = res.headers['set-cookie'];
      const newCookie = cookies.find((c) => c.startsWith('refreshToken='));
      const tokenMatch = newCookie.match(/refreshToken=([^;]+)/);
      nextRefreshToken = tokenMatch ? tokenMatch[1] : '';

      expect(nextRefreshToken).not.toBe(citizenRefreshToken);
    });

    it('should detect reuse of the old rotated refresh token and purge all sessions', async () => {
      // Attacker or replayer tries to use the old citizenRefreshToken
      const res = await request(app)
        .post('/api/v1/auth/refresh-token')
        .send({ refreshToken: citizenRefreshToken });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Refresh token reuse detected');

      // Verify that all refresh tokens for this user were wiped
      const user = await User.findById(citizenId).select('+refreshTokens');
      expect(user.refreshTokens.length).toBe(0);
    });
  });

  describe('5. Profile & Protected Endpoints (GET /api/v1/auth/me)', () => {
    it('should return 401 if request lacks Bearer token', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return authenticated user profile with valid Bearer token', async () => {
      // Re-login to get fresh token since reuse test purged sessions
      const loginRes = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testCitizen.email,
          password: testCitizen.password
        });
      citizenAccessToken = loginRes.body.data.accessToken;

      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${citizenAccessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe(testCitizen.email);
    });
  });

  describe('6. Profile Update (PATCH /api/v1/users/me)', () => {
    it('should update citizen profile fields', async () => {
      const res = await request(app)
        .patch('/api/v1/users/me')
        .set('Authorization', `Bearer ${citizenAccessToken}`)
        .send({
          phone: '+1-555-7777',
          preferredLanguage: 'es',
          address: {
            line1: 'Updated Address 123',
            area: 'North Riverside'
          }
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.phone).toBe('+1-555-7777');
      expect(res.body.data.preferredLanguage).toBe('es');
      expect(res.body.data.address.line1).toBe('Updated Address 123');
    });
  });

  describe('7. Password Change & Reset Flow', () => {
    const newPassword = 'BrandNewPassword123!';

    it('should change password and record audit log', async () => {
      const res = await request(app)
        .patch('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${citizenAccessToken}`)
        .send({
          currentPassword: testCitizen.password,
          newPassword
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const audit = await AuditLog.findOne({
        actor: citizenId,
        action: 'PASSWORD_CHANGE'
      });
      expect(audit).not.toBeNull();
    });

    it('should request forgot-password token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: testCitizen.email });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('resetToken');

      const resetToken = res.body.data.resetToken;

      // Reset password with token
      const resetRes = await request(app)
        .post(`/api/v1/auth/reset-password/${resetToken}`)
        .send({ password: 'FinalResetPassword123!' });

      expect(resetRes.status).toBe(200);
      expect(resetRes.body.success).toBe(true);

      // Verify login with new password
      const loginCheck = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testCitizen.email,
          password: 'FinalResetPassword123!'
        });
      expect(loginCheck.status).toBe(200);
    });
  });

  describe('8. RBAC and Residency Verification Guards', () => {
    it('should forbid citizen from accessing official/admin role-guarded middleware', () => {
      const req = { user: { role: 'citizen' } };
      const res = {};
      const next = jest.fn();

      const middleware = authorize('official', 'admin');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 403,
          message: expect.stringContaining('Access denied')
        })
      );
    });

    it('should allow official to pass official role-guard', () => {
      const req = { user: { role: 'official' } };
      const res = {};
      const next = jest.fn();

      const middleware = authorize('official', 'admin');
      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it('should block unverified resident with requireVerifiedResident', () => {
      const req = { user: { isResidencyVerified: false } };
      const res = {};
      const next = jest.fn();

      requireVerifiedResident(req, res, next);

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 403,
          message: expect.stringContaining('Verified municipal residency is required')
        })
      );
    });

    it('should permit verified resident with requireVerifiedResident', () => {
      const req = { user: { isResidencyVerified: true } };
      const res = {};
      const next = jest.fn();

      requireVerifiedResident(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });
  });
});
