import fs from 'node:fs';
import path from 'node:path';
import {
  ResidencyVerification,
  User,
  Notification,
  AuditLog
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { paginate } from '../utils/pagination.js';
import { env } from '../config/env.js';

class EligibilityService {
  /**
   * Submit residency verification document and address
   */
  async submitEligibility({ userId, file, documentType, addressRaw }) {
    if (!file) {
      throw ApiError.badRequest('Residency verification document file is required.');
    }

    // Check for existing pending verification
    const pendingRequest = await ResidencyVerification.findOne({
      user: userId,
      status: 'pending'
    });

    if (pendingRequest) {
      // Remove newly uploaded file to avoid disk orphans
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
      throw ApiError.conflict(
        'You already have an eligibility verification request pending official review.'
      );
    }

    // Parse address structure
    let parsedAddress;
    if (typeof addressRaw === 'object' && addressRaw !== null) {
      parsedAddress = addressRaw;
    } else if (typeof addressRaw === 'string') {
      try {
        const sanitized = addressRaw.startsWith('"') && addressRaw.endsWith('"')
          ? addressRaw.slice(1, -1)
          : addressRaw;
        const unescaped = sanitized.replace(/\\"/g, '"');
        parsedAddress = JSON.parse(unescaped);
      } catch {
        if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
        throw ApiError.badRequest('Invalid address JSON payload format.');
      }
    } else {
      parsedAddress = {};
    }

    if (!parsedAddress?.line1 || !parsedAddress?.ward || !parsedAddress?.area) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      throw ApiError.badRequest('Address must include line1, ward, and area.');
    }

    const verification = await ResidencyVerification.create({
      user: userId,
      documentType,
      documentUrl: file.filename, // Secure local file identifier
      addressSubmitted: {
        line1: parsedAddress.line1,
        ward: parsedAddress.ward,
        area: parsedAddress.area,
        city: parsedAddress.city || 'Metropolis',
        postalCode: parsedAddress.postalCode || ''
      },
      status: 'pending'
    });

    // Notify user of successful submission
    await Notification.create({
      user: userId,
      type: 'residency_submitted',
      title: 'Residency Verification Received',
      message: 'Your proof of residency has been submitted and is in queue for official review.',
      link: '/eligibility/me'
    });

    return verification;
  }

  /**
   * Get verification status and details for current citizen
   */
  async getMyEligibility(userId) {
    const user = await User.findById(userId).select('name email role isResidencyVerified address');
    if (!user) {
      throw ApiError.notFound('User not found.');
    }

    const latestVerification = await ResidencyVerification.findOne({ user: userId })
      .sort({ createdAt: -1 })
      .populate('reviewedBy', 'name role email');

    return {
      isResidencyVerified: user.isResidencyVerified,
      registeredAddress: user.address,
      latestVerification: latestVerification || null
    };
  }

  /**
   * List eligibility verification requests with filtering and pagination
   */
  async listEligibilityRequests(queryParams) {
    const filter = {};

    // Filter by status
    if (queryParams.status) {
      filter.status = queryParams.status;
    }

    // Filter by municipal area
    if (queryParams.area) {
      filter['addressSubmitted.area'] = queryParams.area;
    }

    // Filter by date range
    if (queryParams.startDate || queryParams.endDate) {
      filter.createdAt = {};
      if (queryParams.startDate) {
        filter.createdAt.$gte = new Date(queryParams.startDate);
      }
      if (queryParams.endDate) {
        filter.createdAt.$lte = new Date(queryParams.endDate);
      }
    }

    return paginate(ResidencyVerification, filter, queryParams, {
      populate: [
        { path: 'user', select: 'name email role phone address isResidencyVerified' },
        { path: 'reviewedBy', select: 'name email role' }
      ]
    });
  }

  /**
   * Review decision on eligibility request
   */
  async reviewDecision({ verificationId, officialId, decision, note = '', ip = '', userAgent = '' }) {
    const verification = await ResidencyVerification.findById(verificationId);
    if (!verification) {
      throw ApiError.notFound('Residency verification request not found.');
    }

    if (verification.status !== 'pending') {
      throw ApiError.badRequest(
        `This request has already been resolved with status '${verification.status}'.`
      );
    }

    const beforeState = verification.toObject();

    if (decision === 'approved') {
      const now = new Date();
      const expiresAt = new Date(now);
      expiresAt.setMonth(expiresAt.getMonth() + env.RESIDENCY_VALIDITY_MONTHS);

      verification.status = 'approved';
      verification.expiresAt = expiresAt;
      verification.reviewedBy = officialId;
      verification.reviewNote = note;

      // Update user residency verification and confirmed municipal address
      await User.findByIdAndUpdate(verification.user, {
        $set: {
          isResidencyVerified: true,
          'address.line1': verification.addressSubmitted.line1,
          'address.ward': verification.addressSubmitted.ward,
          'address.area': verification.addressSubmitted.area,
          'address.city': verification.addressSubmitted.city,
          'address.postalCode': verification.addressSubmitted.postalCode
        }
      });

      // Notification
      await Notification.create({
        user: verification.user,
        type: 'residency_approved',
        title: 'Residency Verification Approved',
        message: `Your municipal residency has been approved. You are now eligible to submit proposals and vote on projects until ${expiresAt.toLocaleDateString()}.`,
        link: '/eligibility/me'
      });
    } else {
      verification.status = 'rejected';
      verification.reviewedBy = officialId;
      verification.reviewNote = note;

      // User residency remains unverified
      await User.findByIdAndUpdate(verification.user, {
        $set: { isResidencyVerified: false }
      });

      await Notification.create({
        user: verification.user,
        type: 'residency_rejected',
        title: 'Residency Verification Declined',
        message: `Your proof of residency could not be verified. Note: ${note || 'Submitted documentation was incomplete or illegible.'}`,
        link: '/eligibility/reverify'
      });
    }

    await verification.save();

    // The uploaded proof is needed only while the request is awaiting review.
    // Keep the status/decision metadata for eligibility and audit history, but
    // remove the sensitive file once the decision has been recorded.
    const documentPath = path.resolve('uploads', 'residency', verification.documentUrl);
    try {
      await fs.promises.unlink(documentPath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.error(`Unable to remove reviewed residency document ${verification._id}:`, error);
      }
    }

    // Write audit log entry
    await AuditLog.create({
      actor: officialId,
      action: 'RESIDENCY_VERIFICATION_DECISION',
      entity: 'ResidencyVerification',
      entityId: verification._id.toString(),
      before: beforeState,
      after: verification.toObject(),
      ip,
      userAgent
    });

    return verification;
  }

  /**
   * Re-verify residency (when expired or address changed)
   */
  async reverify({ userId, file, documentType, addressRaw }) {
    // Check if user has an existing approved or expired record and archive/update
    return this.submitEligibility({ userId, file, documentType, addressRaw });
  }

  /**
   * Retrieve request details and check access permissions
   */
  async getEligibilityById(verificationId, currentUser) {
    const verification = await ResidencyVerification.findById(verificationId)
      .populate('user', 'name email role phone address isResidencyVerified')
      .populate('reviewedBy', 'name email role');

    if (!verification) {
      throw ApiError.notFound('Residency verification request not found.');
    }

    // Access control: Only officials/admins or the citizen owner can inspect
    const isOwner = verification.user._id.toString() === currentUser._id.toString();
    const isPrivileged = ['official', 'admin'].includes(currentUser.role);

    if (!isOwner && !isPrivileged) {
      throw ApiError.forbidden('Forbidden: You do not have permission to view this verification.');
    }

    const verificationObj = verification.toObject();
    verificationObj.documentDownloadUrl = `/api/v1/eligibility/${verification._id}/document`;

    return verificationObj;
  }

  /**
   * Securely retrieve the file path for document streaming
   */
  async getSecureDocumentPath(verificationId, currentUser) {
    const verification = await ResidencyVerification.findById(verificationId);
    if (!verification) {
      throw ApiError.notFound('Residency verification request not found.');
    }

    const isOwner = verification.user.toString() === currentUser._id.toString();
    const isPrivileged = ['official', 'admin'].includes(currentUser.role);

    if (!isOwner && !isPrivileged) {
      throw ApiError.forbidden('Forbidden: You do not have permission to access this document.');
    }

    const filePath = path.resolve('uploads', 'residency', verification.documentUrl);
    if (!fs.existsSync(filePath)) {
      throw ApiError.notFound('Document file not found on server.');
    }

    return filePath;
  }
}

export const eligibilityService = new EligibilityService();
