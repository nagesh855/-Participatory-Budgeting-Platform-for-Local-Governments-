import { eligibilityService } from '../services/eligibility.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Submit proof of residency with uploaded document
 * @route POST /api/v1/eligibility
 * @access Protected (Citizen)
 */
export const submitEligibility = asyncHandler(async (req, res) => {
  const verification = await eligibilityService.submitEligibility({
    userId: req.user._id,
    file: req.file,
    documentType: req.body.documentType,
    addressRaw: req.body.address
  });

  return new ApiResponse(
    201,
    verification,
    'Residency verification submitted successfully and queued for review'
  ).send(res);
});

/**
 * Get current user's eligibility and residency status
 * @route GET /api/v1/eligibility/me
 * @access Protected (Citizen)
 */
export const getMyEligibility = asyncHandler(async (req, res) => {
  const status = await eligibilityService.getMyEligibility(req.user._id);
  return new ApiResponse(200, status, 'Current residency verification status').send(res);
});

/**
 * List all residency verification requests with filters and pagination
 * @route GET /api/v1/eligibility
 * @access Protected (Official, Admin)
 */
export const listEligibility = asyncHandler(async (req, res) => {
  const { data, meta } = await eligibilityService.listEligibilityRequests(req.query);
  return new ApiResponse(200, data, 'Eligibility verification requests retrieved', meta).send(res);
});

/**
 * Submit official review decision on residency verification
 * @route PATCH /api/v1/eligibility/:id/decision
 * @access Protected (Official, Admin)
 */
export const reviewDecision = asyncHandler(async (req, res) => {
  const verification = await eligibilityService.reviewDecision({
    verificationId: req.params.id,
    officialId: req.user._id,
    decision: req.body.decision,
    note: req.body.note,
    ip: req.ip,
    userAgent: req.get('user-agent')
  });

  return new ApiResponse(
    200,
    verification,
    `Residency verification has been ${req.body.decision}`
  ).send(res);
});

/**
 * Re-verify residency when expired or address changed
 * @route POST /api/v1/eligibility/reverify
 * @access Protected (Citizen)
 */
export const reverify = asyncHandler(async (req, res) => {
  const verification = await eligibilityService.reverify({
    userId: req.user._id,
    file: req.file,
    documentType: req.body.documentType,
    addressRaw: req.body.address
  });

  return new ApiResponse(
    201,
    verification,
    'Re-verification request submitted successfully and queued for review'
  ).send(res);
});

/**
 * Get detailed verification info by ID
 * @route GET /api/v1/eligibility/:id
 * @access Protected (Official, Admin, Owner)
 */
export const getEligibilityById = asyncHandler(async (req, res) => {
  const verification = await eligibilityService.getEligibilityById(req.params.id, req.user);
  return new ApiResponse(200, verification, 'Verification request details').send(res);
});

/**
 * Stream/download protected document file securely
 * @route GET /api/v1/eligibility/:id/document
 * @access Protected (Official, Admin, Owner)
 */
export const getDocument = asyncHandler(async (req, res) => {
  const filePath = await eligibilityService.getSecureDocumentPath(req.params.id, req.user);
  return res.sendFile(filePath);
});
