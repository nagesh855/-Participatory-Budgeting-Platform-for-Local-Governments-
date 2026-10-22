import { Router } from 'express';
import {
  eraseIdentity, enrollFace, getIdentityMethods, initiateAadhaar, sendOtp,
  verifyAadhaarOtp, resendAadhaarOtp, verifyFace, verifyOtp, webauthnAuthOptions,
  webauthnAuthVerify, webauthnRegisterOptions, webauthnRegisterVerify
} from '../controllers/identity.controller.js';
import { authenticate, requireVerifiedResident } from '../middlewares/auth.middleware.js';
import { identityLimiter } from '../middlewares/rateLimiter.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  aadhaarInitiateSchema, aadhaarVerifySchema, cycleIdentitySchema, faceSchema,
  otpSendSchema, otpVerifySchema, registerOptionsSchema, registerVerifySchema, webauthnVerifySchema
} from '../validators/identity.validators.js';

const router = Router();
router.use(authenticate, identityLimiter);

router.get('/methods/:cycleId', getIdentityMethods);
router.post('/webauthn/register-options', validate({ body: registerOptionsSchema }), webauthnRegisterOptions);
router.post('/webauthn/register-verify', validate({ body: registerVerifySchema }), webauthnRegisterVerify);
router.post('/webauthn/auth-options', requireVerifiedResident, validate({ body: cycleIdentitySchema }), webauthnAuthOptions);
router.post('/webauthn/auth-verify', requireVerifiedResident, validate({ body: webauthnVerifySchema }), webauthnAuthVerify);
router.post('/face/enroll', validate({ body: faceSchema }), enrollFace);
router.post('/face/verify', requireVerifiedResident, validate({ body: faceSchema }), verifyFace);
router.post('/aadhaar/initiate', requireVerifiedResident, validate({ body: aadhaarInitiateSchema }), initiateAadhaar);
router.post('/aadhaar/verify-otp', requireVerifiedResident, validate({ body: aadhaarVerifySchema }), verifyAadhaarOtp);
router.post('/aadhaar/resend-otp', requireVerifiedResident, validate({ body: otpVerifySchema.fork('otp', (schema) => schema.optional()) }), resendAadhaarOtp);
router.post('/otp/send', requireVerifiedResident, validate({ body: otpSendSchema }), sendOtp);
// Compatibility alias for the already shipped citizen UI.
router.post('/otp/initiate', requireVerifiedResident, validate({ body: otpSendSchema }), sendOtp);
router.post('/otp/verify', requireVerifiedResident, validate({ body: otpVerifySchema }), verifyOtp);
router.delete('/me', eraseIdentity);

export default router;
