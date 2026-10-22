import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse
} from '@simplewebauthn/server';
import {
  AadhaarChallenge, AuditLog, BudgetCycle, FaceTemplate, IdentityChallenge,
  IdentityCredential, IdentityToken, SystemSetting
} from '../../models/index.js';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';
import { hashToken } from '../../utils/token.js';
import { identityProviders, isIdentityProviderAvailable } from './providers.js';

const TOKEN_TTL_MS = 5 * 60_000;
const OTP_TTL_MS = 5 * 60_000;
const OTP_RESEND_MS = 60_000;
const MAX_ATTEMPTS = 3;

const toId = (value) => String(value?._id || value);
const saveAudit = (user, method, outcome, reason = 'verified', cycleId = null) => AuditLog.create({
  actor: user._id,
  action: `IDENTITY_${method.toUpperCase()}_${outcome.toUpperCase()}`,
  entity: 'IdentityVerification',
  entityId: user._id,
  after: { method, outcome, reason, ...(cycleId ? { cycleId: String(cycleId) } : {}) }
});
const getCycle = async (cycleId) => {
  if (!cycleId) throw ApiError.badRequest('A budget cycle is required for identity verification.');
  const cycle = await BudgetCycle.findById(cycleId);
  if (!cycle) throw ApiError.notFound('Budget cycle not found.');
  return cycle;
};
const methodEnabled = (cycle, method) => Boolean(cycle.votingConfig?.identityMethods?.[method]);
const requireMethod = (cycle, method) => {
  if (!methodEnabled(cycle, method)) throw ApiError.forbidden('This identity verification method is not enabled for this cycle.');
  const providerName = { faceCheck: 'face', aadhaar: 'aadhaar', otpFallback: 'otp' }[method];
  if (providerName && !isIdentityProviderAvailable(providerName)) throw ApiError.unprocessable('This identity verification method has no production provider configured.');
};
const saveChallenge = (user, { cycleId = null, method, purpose, challenge, ttl = 5 * 60_000 }) => IdentityChallenge.create({
  user: user._id, cycle: cycleId, method, purpose, challenge, expiresAt: new Date(Date.now() + ttl)
});
const takeChallenge = async (user, method, purpose) => {
  const challenge = await IdentityChallenge.findOne({ user: user._id, method, purpose, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
  if (!challenge) throw ApiError.badRequest('This verification attempt has expired. Start again.');
  await IdentityChallenge.deleteMany({ user: user._id, method, purpose });
  return challenge;
};
const issueIdentityToken = async (user, cycleId, method) => {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS);
  const token = jwt.sign({ sub: toId(user), cycleId: String(cycleId), method, jti, purpose: 'vote_identity' }, env.IDENTITY_TOKEN_SECRET, { expiresIn: '5m', issuer: 'civic-voice-identity' });
  await IdentityToken.create({ jtiHash: hashToken(jti), user: user._id, cycle: cycleId, method, expiresAt });
  return { identityToken: token, expiresAt };
};
const verifyForCycle = async (user, cycleId, method) => {
  const cycle = await getCycle(cycleId);
  requireMethod(cycle, method);
  if (!user.isResidencyVerified || user.status !== 'active') throw ApiError.forbidden('An active verified resident account is required.');
  return cycle;
};
const key = () => {
  if (env.IDENTITY_ENCRYPTION_KEY) return Buffer.from(env.IDENTITY_ENCRYPTION_KEY, 'hex');
  if (env.isProduction) throw ApiError.internal('Identity template encryption is not configured.');
  return crypto.createHash('sha256').update(`civic-identity-template:${env.JWT_SECRET}`).digest();
};
const encrypt = (value) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ciphertext = Buffer.concat([cipher.update(value), cipher.final()]);
  return { ciphertext: ciphertext.toString('base64'), iv: iv.toString('base64'), authTag: cipher.getAuthTag().toString('base64') };
};
const decrypt = ({ ciphertext, iv, authTag }) => {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(authTag, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'base64')), decipher.final()]);
};
const scoreBand = (score) => score >= 0.9 ? 'high' : score >= env.IDENTITY_FACE_MATCH_THRESHOLD ? 'medium' : 'low';
const decodeFrame = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

export const identityService = {
  async methods(cycleId) {
    const cycle = await getCycle(cycleId);
    const configured = cycle.votingConfig?.identityMethods?.toObject?.() || cycle.votingConfig?.identityMethods || {};
    const identityMethods = {
      ...configured,
      faceCheck: Boolean(configured.faceCheck && isIdentityProviderAvailable('face')),
      aadhaar: Boolean(configured.aadhaar && isIdentityProviderAvailable('aadhaar')),
      otpFallback: Boolean(configured.otpFallback && isIdentityProviderAvailable('otp'))
    };
    return {
      cycleId: String(cycle._id),
      required: Boolean(cycle.votingConfig?.requireIdentityVerification),
      identityMethods
    };
  },

  async registerOptions(user) {
    const credentials = await IdentityCredential.find({ user: user._id }).select('credentialId transports').lean();
    const options = await generateRegistrationOptions({
      rpName: env.WEBAUTHN_RP_NAME,
      rpID: env.WEBAUTHN_RP_ID,
      userID: Buffer.from(toId(user)),
      userName: user.email,
      userDisplayName: user.name,
      attestationType: 'none',
      excludeCredentials: credentials.map((credential) => ({ id: credential.credentialId, transports: credential.transports })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' }
    });
    await IdentityChallenge.deleteMany({ user: user._id, method: 'webauthn', purpose: 'register' });
    await saveChallenge(user, { method: 'webauthn', purpose: 'register', challenge: options.challenge });
    return { optionsJSON: options, existingDevices: credentials.length };
  },

  async registerVerify(user, response, deviceName) {
    let outcome = 'failure'; let reason = 'invalid_credential';
    try {
      const pending = await takeChallenge(user, 'webauthn', 'register');
      const verification = await verifyRegistrationResponse({ response, expectedChallenge: pending.challenge, expectedOrigin: env.WEBAUTHN_ORIGIN, expectedRPID: env.WEBAUTHN_RP_ID, requireUserVerification: false });
      if (!verification.verified || !verification.registrationInfo) throw ApiError.badRequest('The authenticator response could not be verified.');
      const info = verification.registrationInfo;
      const credential = info.credential || { id: info.credentialID, publicKey: info.credentialPublicKey, counter: info.counter };
      const credentialId = typeof credential.id === 'string' ? credential.id : Buffer.from(credential.id).toString('base64url');
      const existing = await IdentityCredential.findOne({ credentialId });
      if (existing && String(existing.user) !== String(user._id)) throw ApiError.conflict('This device credential is already registered to another account.');
      if (existing) Object.assign(existing, { publicKey: Buffer.from(credential.publicKey), counter: credential.counter, transports: response.response?.transports || [], deviceName });
      else await IdentityCredential.create({ user: user._id, credentialId, publicKey: Buffer.from(credential.publicKey), counter: credential.counter, transports: response.response?.transports || [], deviceName });
      if (existing) await existing.save();
      outcome = 'success'; reason = 'credential_registered';
      return { verified: true, registered: true };
    } finally { await saveAudit(user, 'webauthn_register', outcome, reason); }
  },

  async authOptions(user, cycleId) {
    const cycle = await verifyForCycle(user, cycleId, 'webauthn');
    const credentials = await IdentityCredential.find({ user: user._id }).select('credentialId transports').lean();
    if (!credentials.length) return { enrolled: false, hasCredentials: false };
    const options = await generateAuthenticationOptions({
      rpID: env.WEBAUTHN_RP_ID,
      userVerification: 'preferred',
      allowCredentials: credentials.map((credential) => ({ id: credential.credentialId, transports: credential.transports }))
    });
    await IdentityChallenge.deleteMany({ user: user._id, method: 'webauthn', purpose: 'authenticate' });
    await saveChallenge(user, { cycleId: cycle._id, method: 'webauthn', purpose: 'authenticate', challenge: options.challenge });
    return { optionsJSON: options, hasCredentials: true };
  },

  async authVerify(user, response) {
    let pending;
    let outcome = 'failure'; let reason = 'invalid_assertion';
    try {
      pending = await takeChallenge(user, 'webauthn', 'authenticate');
      const credential = await IdentityCredential.findOne({ credentialId: response.id, user: user._id }).select('+publicKey');
      if (!credential) throw ApiError.unauthorized('This device is not registered to your account.');
      const verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: pending.challenge,
        expectedOrigin: env.WEBAUTHN_ORIGIN,
        expectedRPID: env.WEBAUTHN_RP_ID,
        credential: { id: credential.credentialId, publicKey: credential.publicKey, counter: credential.counter, transports: credential.transports },
        requireUserVerification: false
      });
      if (!verification.verified || !verification.authenticationInfo) throw ApiError.unauthorized('The authenticator assertion could not be verified.');
      const { newCounter } = verification.authenticationInfo;
      const update = await IdentityCredential.updateOne({ _id: credential._id, counter: credential.counter }, { $set: { counter: newCounter } });
      if (!update.modifiedCount && newCounter !== credential.counter) throw ApiError.conflict('This credential counter is invalid. Try another registered device.');
      const result = await issueIdentityToken(user, pending.cycle, 'webauthn');
      outcome = 'success'; reason = 'assertion_verified';
      return result;
    } finally { await saveAudit(user, 'webauthn_auth', outcome, reason, pending?.cycle); }
  },

  async faceEnroll(user, { image, livenessPromptsCompleted, consent }) {
    if (!consent) throw ApiError.badRequest('Consent is required before face enrollment.');
    if (livenessPromptsCompleted < 2) throw ApiError.badRequest('Complete the on-screen liveness prompts first.');
    let frame = decodeFrame(image); let outcome = 'failure'; let reason = 'provider_error';
    try {
      const template = await identityProviders.face?.enroll(frame);
      if (!template) throw ApiError.unprocessable('A face verification provider is not configured.');
      const encrypted = encrypt(Buffer.from(template));
      await FaceTemplate.findOneAndUpdate({ user: user._id }, { $set: { user: user._id, ...encrypted } }, { upsert: true, new: true });
      outcome = 'success'; reason = 'template_enrolled';
      return { enrolled: true };
    } finally { frame.fill(0); frame = null; await saveAudit(user, 'face_enroll', outcome, reason); }
  },

  async faceVerify(user, { cycleId, image, livenessPromptsCompleted, consent }) {
    let cycle; let frame = null; let outcome = 'failure'; let reason = 'verification_rejected';
    try {
      cycle = await verifyForCycle(user, cycleId, 'faceCheck');
      if (!consent) throw ApiError.badRequest('Consent is required before face verification.');
      if (livenessPromptsCompleted < 2) throw ApiError.badRequest('Complete the on-screen liveness prompts first.');
      frame = decodeFrame(image);
      reason = 'no_template';
      const stored = await FaceTemplate.findOne({ user: user._id }).select('+ciphertext +iv +authTag').lean();
      if (!stored) throw ApiError.badRequest('Enroll a face check in your profile before using this method.');
      const template = decrypt(stored);
      const result = await identityProviders.face?.verify(frame, template);
      template.fill(0);
      if (!result) throw ApiError.unprocessable('A face verification provider is not configured.');
      const band = scoreBand(Number(result.score) || 0);
      if (!result.matched || Number(result.score) < env.IDENTITY_FACE_MATCH_THRESHOLD) {
        outcome = 'failure'; reason = band === 'low' ? 'low_confidence_manual_review' : 'no_match';
        return { verified: false, scoreBand: band, manualReviewRequired: band === 'low', message: 'The automated face check did not confirm a match. You can use OTP or request manual review.' };
      }
      const token = await issueIdentityToken(user, cycle._id, 'face');
      outcome = 'success'; reason = 'face_match';
      return { ...token, verified: true, scoreBand: band };
    } finally { frame?.fill(0); frame = null; await saveAudit(user, 'face_verify', outcome, reason, cycle?._id); }
  },

  async aadhaarInitiate(user, { cycleId, identifier }) {
    const cycle = await verifyForCycle(user, cycleId, 'aadhaar');
    if (!user.isResidencyVerified) throw ApiError.forbidden('An active verified resident account is required.');
    if (!/^\d{12}$/.test(identifier) && !/^\d{16}$/.test(identifier)) throw ApiError.badRequest('Enter a 12-digit Aadhaar number or 16-digit Virtual ID.');
    if (/^\d{12}$/.test(identifier) && !isValidVerhoeff(identifier)) throw ApiError.badRequest('The Aadhaar number failed its checksum.');
    const provider = identityProviders.aadhaar;
    if (!provider) throw ApiError.unprocessable('An authorised Aadhaar provider is not configured.');
    const result = await provider.initiate({ userId: toId(user), cycleId: String(cycle._id), identifier });
    const now = Date.now();
    const session = await AadhaarChallenge.create({ user: user._id, cycle: cycle._id, providerRef: result.providerRef, last4: identifier.slice(-4), attempts: 0, resendAt: new Date(now + OTP_RESEND_MS), expiresAt: new Date(now + OTP_TTL_MS) });
    // Never persist the identifier or include it in logs/provider session records.
    return { transactionId: String(session._id), maskedIdentifier: `XXXX XXXX ${session.last4}`, attemptsLeft: MAX_ATTEMPTS, resendAfterSeconds: 60, notice: 'Verified through an authorised UIDAI provider. We never store your Aadhaar number.' };
  },

  async aadhaarVerify(user, { transactionId, otp }) {
    const session = await AadhaarChallenge.findOne({ _id: transactionId, user: user._id, expiresAt: { $gt: new Date() } });
    if (!session || session.lockedAt || session.attempts >= MAX_ATTEMPTS) {
      await saveAudit(user, 'aadhaar_otp', 'failure', 'challenge_locked_or_expired', session?.cycle);
      throw ApiError.forbidden('This Aadhaar verification attempt is locked or expired. Restart verification or use OTP fallback.');
    }
    let verified = false;
    try { verified = Boolean((await identityProviders.aadhaar?.verifyOtp({ providerRef: session.providerRef, otp }))?.verified); }
    catch { verified = false; }
    if (!verified) {
      session.attempts += 1;
      if (session.attempts >= MAX_ATTEMPTS) session.lockedAt = new Date();
      await session.save();
      await saveAudit(user, 'aadhaar_otp', 'failure', session.lockedAt ? 'attempts_locked' : 'incorrect_otp', session.cycle);
      throw ApiError.unauthorized(`The OTP could not be verified. ${Math.max(0, MAX_ATTEMPTS - session.attempts)} attempt(s) remain.`);
    }
    const token = await issueIdentityToken(user, session.cycle, 'aadhaar');
    await saveAudit(user, 'aadhaar_otp', 'success', 'provider_otp_verified', session.cycle);
    await AadhaarChallenge.deleteOne({ _id: session._id });
    return token;
  },

  async aadhaarResend(user, transactionId) {
    const session = await AadhaarChallenge.findOne({ _id: transactionId, user: user._id, expiresAt: { $gt: new Date() }, lockedAt: null });
    if (!session || session.attempts >= MAX_ATTEMPTS) throw ApiError.forbidden('This Aadhaar OTP session is locked or expired.');
    if (session.resendAt > new Date()) throw ApiError.tooManyRequests('Wait before requesting another provider OTP.');
    const provider = identityProviders.aadhaar;
    if (!provider?.resendOtp) throw ApiError.unprocessable('The configured Aadhaar provider does not support OTP resend.');
    const next = await provider.resendOtp({ providerRef: session.providerRef });
    session.providerRef = next.providerRef;
    session.resendAt = new Date(Date.now() + OTP_RESEND_MS);
    await session.save();
    return { transactionId: String(session._id), attemptsLeft: MAX_ATTEMPTS - session.attempts, resendAfterSeconds: 60 };
  },

  async otpSend(user, cycleId) {
    const cycle = await verifyForCycle(user, cycleId, 'otpFallback');
    if (!user.phone) throw ApiError.badRequest('Add a registered mobile number to your profile before using OTP fallback.');
    const recent = await IdentityChallenge.findOne({ user: user._id, method: 'otp', purpose: 'otp', createdAt: { $gt: new Date(Date.now() - OTP_RESEND_MS) } });
    if (recent) throw ApiError.tooManyRequests('Wait 60 seconds before requesting another OTP.');
    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    const provider = identityProviders.otp;
    const delivery = await provider?.send({ mobile: user.phone, code });
    if (!delivery) throw ApiError.unprocessable('An SMS OTP provider is not configured.');
    const challenge = await saveChallenge(user, { cycleId: cycle._id, method: 'otp', purpose: 'otp', challenge: `${delivery.providerRef}:${hashToken(code)}`, ttl: OTP_TTL_MS });
    return { transactionId: String(challenge._id), attemptsLeft: MAX_ATTEMPTS, resendAfterSeconds: 60, maskedMobile: `••••${user.phone.slice(-4)}` };
  },

  async otpVerify(user, { transactionId, otp }) {
    const challenge = await IdentityChallenge.findOne({ _id: transactionId, user: user._id, method: 'otp', purpose: 'otp', expiresAt: { $gt: new Date() } });
    if (!challenge) {
      await saveAudit(user, 'otp', 'failure', 'challenge_expired');
      throw ApiError.badRequest('This OTP has expired. Request a new code.');
    }
    const [providerRef, codeHash] = challenge.challenge.split(':');
    const expected = hashToken(otp);
    const matches = expected.length === codeHash.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(codeHash));
    const providerVerified = matches && Boolean(await identityProviders.otp?.verify(providerRef, otp));
    if (!providerVerified) {
      challenge.attempts = Number(challenge.attempts || 0) + 1;
      if (challenge.attempts >= MAX_ATTEMPTS) await IdentityChallenge.deleteOne({ _id: challenge._id });
      else await challenge.save();
      await saveAudit(user, 'otp', 'failure', challenge.attempts >= MAX_ATTEMPTS ? 'attempts_locked' : 'incorrect_otp', challenge.cycle);
      throw ApiError.unauthorized(`The OTP could not be verified. ${Math.max(0, MAX_ATTEMPTS - challenge.attempts)} attempt(s) remain.`);
    }
    const token = await issueIdentityToken(user, challenge.cycle, 'otp');
    await saveAudit(user, 'otp', 'success', 'verified', challenge.cycle);
    await IdentityChallenge.deleteOne({ _id: challenge._id });
    return token;
  },

  async erase(user) {
    const [credentials, templates, challenges, tokens, aadhaar] = await Promise.all([
      IdentityCredential.deleteMany({ user: user._id }), FaceTemplate.deleteMany({ user: user._id }),
      IdentityChallenge.deleteMany({ user: user._id }), IdentityToken.deleteMany({ user: user._id }), AadhaarChallenge.deleteMany({ user: user._id })
    ]);
    await saveAudit(user, 'erase', 'success', 'credentials_and_templates_deleted');
    return { credentialsDeleted: credentials.deletedCount, templatesDeleted: templates.deletedCount, pendingAttemptsDeleted: challenges.deletedCount + aadhaar.deletedCount, tokensRevoked: tokens.deletedCount };
  },

  async retentionDays() {
    const setting = await SystemSetting.findOne({ key: 'identityTemplateRetentionDays' }).select('value').lean();
    return Number(setting?.value) || env.IDENTITY_TEMPLATE_RETENTION_DAYS;
  }
};

export function isValidVerhoeff(value) {
  const multiplication = [
    [0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],
    [4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],
    [8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]
  ];
  const permutation = [
    [0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],
    [9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]
  ];
  if (!/^\d{12}$/.test(value)) return false;
  let checksum = 0;
  for (let index = 0; index < value.length; index += 1) checksum = multiplication[checksum][permutation[(value.length - index) % 8][Number(value[index])]];
  return checksum === 0;
}
