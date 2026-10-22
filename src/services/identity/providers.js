import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

const otpStore = new Map();

export const mockAadhaarProvider = {
  developmentOnly: true,
  async initiate({ userId, cycleId }) {
    if (env.isProduction) throw ApiError.unprocessable('An authorised Aadhaar provider is not configured.');
    const providerRef = crypto.randomUUID();
    otpStore.set(providerRef, { userId: String(userId), cycleId: String(cycleId), otp: '123456', expiresAt: Date.now() + 5 * 60_000 });
    return { providerRef };
  },
  async verifyOtp({ providerRef, otp }) {
    if (env.isProduction) throw ApiError.unprocessable('An authorised Aadhaar provider is not configured.');
    const record = otpStore.get(providerRef);
    if (!record || record.expiresAt < Date.now() || record.otp !== otp) return { verified: false };
    otpStore.delete(providerRef);
    return { verified: true };
  },
  async resendOtp({ providerRef }) {
    if (env.isProduction) throw ApiError.unprocessable('An authorised Aadhaar provider is not configured.');
    const current = otpStore.get(providerRef);
    if (!current || current.expiresAt < Date.now()) throw ApiError.badRequest('Provider OTP session expired.');
    const nextRef = crypto.randomUUID();
    otpStore.delete(providerRef);
    otpStore.set(nextRef, { ...current, expiresAt: Date.now() + 5 * 60_000 });
    return { providerRef: nextRef };
  },
  async uidaiFaceAuth() {
    throw ApiError.unprocessable('UIDAI face authentication is available only through a configured authorised provider.');
  }
};

export const mockFaceProvider = {
  developmentOnly: true,
  async enroll(frame) {
    if (env.isProduction) throw ApiError.unprocessable('A face verification provider is not configured.');
    // Deterministic provider stub for automated development/testing only; it is not face recognition.
    return crypto.createHash('sha256').update(frame).digest();
  },
  async verify(frame, template) {
    if (env.isProduction) throw ApiError.unprocessable('A face verification provider is not configured.');
    const candidate = crypto.createHash('sha256').update(frame).digest();
    const matched = candidate.length === template.length && crypto.timingSafeEqual(candidate, template);
    return { matched, score: matched ? 1 : 0.12 };
  }
};

export const mockOtpProvider = {
  developmentOnly: true,
  async send({ mobile, code }) {
    if (env.isProduction) throw ApiError.unprocessable('An SMS OTP provider is not configured.');
    const providerRef = crypto.randomUUID();
    otpStore.set(providerRef, { mobile, otp: code, expiresAt: Date.now() + 5 * 60_000 });
    return { providerRef };
  },
  async verify(providerRef, otp) {
    if (env.isProduction) throw ApiError.unprocessable('An SMS OTP provider is not configured.');
    const record = otpStore.get(providerRef);
    const valid = Boolean(record && record.expiresAt >= Date.now() && record.otp === otp);
    if (valid) otpStore.delete(providerRef);
    return valid;
  }
};

/** Replace adapters during production bootstrap with authorised provider implementations. */
export const identityProviders = {
  aadhaar: env.IDENTITY_AADHAAR_PROVIDER === 'mock' ? mockAadhaarProvider : null,
  face: env.IDENTITY_FACE_PROVIDER === 'mock' ? mockFaceProvider : null,
  otp: mockOtpProvider
};

export async function loadIdentityProviderModule(modulePath) {
  if (!modulePath) return;
  const moduleUrl = modulePath.startsWith('file:') ? modulePath : pathToFileURL(path.resolve(process.cwd(), modulePath)).href;
  const adapters = await import(moduleUrl);
  if (adapters.aadhaarProvider) identityProviders.aadhaar = adapters.aadhaarProvider;
  if (adapters.faceProvider) identityProviders.face = adapters.faceProvider;
  if (adapters.otpProvider) identityProviders.otp = adapters.otpProvider;
}

export function installIdentityProvider(name, adapter) {
  if (!['aadhaar', 'face', 'otp'].includes(name) || !adapter) throw new TypeError('Invalid identity provider adapter.');
  identityProviders[name] = adapter;
}

export const isIdentityProviderAvailable = (name) => {
  const provider = identityProviders[name];
  return Boolean(provider && !(env.isProduction && provider.developmentOnly));
};
