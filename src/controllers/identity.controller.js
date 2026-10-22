import { identityService } from '../services/identity/identity.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const send = (res, status, message, data) => new ApiResponse(status, data, message).send(res);

export const getIdentityMethods = asyncHandler(async (req, res) => send(res, 200, 'Identity methods retrieved.', await identityService.methods(req.params.cycleId)));
export const webauthnRegisterOptions = asyncHandler(async (req, res) => send(res, 200, 'Registration options created.', await identityService.registerOptions(req.user)));
export const webauthnRegisterVerify = asyncHandler(async (req, res) => send(res, 200, 'Passkey registered.', await identityService.registerVerify(req.user, req.body, req.body.deviceName)));
export const webauthnAuthOptions = asyncHandler(async (req, res) => send(res, 200, 'Authentication options created.', await identityService.authOptions(req.user, req.body.cycleId)));
export const webauthnAuthVerify = asyncHandler(async (req, res) => send(res, 200, 'Identity verified.', await identityService.authVerify(req.user, req.body)));
export const enrollFace = asyncHandler(async (req, res) => {
  const payload = req.body;
  req.body.image = undefined;
  return send(res, 201, 'Face check enrolled.', await identityService.faceEnroll(req.user, payload));
});
export const verifyFace = asyncHandler(async (req, res) => {
  const payload = req.body;
  req.body.image = undefined;
  return send(res, 200, 'Face check completed.', await identityService.faceVerify(req.user, payload));
});
export const initiateAadhaar = asyncHandler(async (req, res) => send(res, 200, 'Provider OTP initiated.', await identityService.aadhaarInitiate(req.user, req.body)));
export const verifyAadhaarOtp = asyncHandler(async (req, res) => send(res, 200, 'Aadhaar provider verification completed.', await identityService.aadhaarVerify(req.user, req.body)));
export const resendAadhaarOtp = asyncHandler(async (req, res) => send(res, 200, 'Provider OTP resent.', await identityService.aadhaarResend(req.user, req.body.transactionId)));
export const sendOtp = asyncHandler(async (req, res) => send(res, 200, 'Fallback OTP sent.', await identityService.otpSend(req.user, req.body.cycleId)));
export const verifyOtp = asyncHandler(async (req, res) => send(res, 200, 'Fallback OTP verified.', await identityService.otpVerify(req.user, req.body)));
export const eraseIdentity = asyncHandler(async (req, res) => send(res, 200, 'Identity credentials and templates deleted.', await identityService.erase(req.user)));
