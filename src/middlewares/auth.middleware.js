import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/token.js';
import { createRateLimiter } from './rateLimiter.middleware.js';

/**
 * JWT Authentication Middleware
 * Validates Bearer token from Authorization header or signed cookies,
 * verifies user existence in MongoDB, and checks for account suspension.
 */
export const authenticate = asyncHandler(async (req, res, next) => {
  let token;

  // 1. Extract Bearer token from header or cookie
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    throw ApiError.unauthorized('Authentication token is required. Please log in.');
  }

  // 2. Verify signature & expiration
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Authentication token has expired. Please refresh your session.');
    }
    throw ApiError.unauthorized('Invalid authentication token.');
  }

  // 3. Verify user active state in database
  const user = await User.findById(decoded.id);
  if (!user) {
    throw ApiError.unauthorized('The user account associated with this token no longer exists.');
  }

  if (user.status === 'suspended') {
    throw ApiError.forbidden('Your account is currently suspended. Please contact administration.');
  }

  // Attach authenticated user to request context
  req.user = user;
  next();
});

/**
 * Role-Based Access Control (RBAC) Middleware
 * Restricts route access to specified roles.
 *
 * @param {...string} roles - Permitted roles (e.g. 'admin', 'official', 'citizen')
 * @returns {import('express').RequestHandler}
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required before authorization.'));
    }

    if (!roles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Forbidden: Access denied. Required role: [${roles.join(', ')}]. Current role: '${req.user.role}'.`
        )
      );
    }

    next();
  };
};

/**
 * Residency Verification Guard
 * Blocks citizens from participating in voting or high-trust actions until residency is approved.
 */
export const requireVerifiedResident = (req, res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required.'));
  }

  if (!req.user.isResidencyVerified) {
    return next(
      ApiError.forbidden(
        'Forbidden: Verified municipal residency is required to perform this action. Please submit residency verification documents.'
      )
    );
  }

  next();
};

/**
 * Resource Ownership or Elevated Role Guard
 * Permits action if user owns the target resource OR possesses an elevated role.
 *
 * @param {import('mongoose').Model} model - Mongoose model to query
 * @param {...string} roles - Elevated roles that can bypass ownership (e.g. 'admin', 'official')
 * @returns {import('express').RequestHandler}
 */
export const ownerOrRole = (model, ...roles) => {
  return asyncHandler(async (req, res, next) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required.');
    }

    // 1. Bypass check if user has an elevated role
    if (roles.includes(req.user.role)) {
      return next();
    }

    // 2. Fetch resource to verify ownership
    const resource = await model.findById(req.params.id);
    if (!resource) {
      throw ApiError.notFound('Target resource not found.');
    }

    // Check potential ownership fields across schemas (author, user, createdBy, voter)
    const ownerId =
      resource.author?.toString() ||
      resource.user?.toString() ||
      resource.createdBy?.toString() ||
      resource.voter?.toString();

    if (!ownerId || ownerId !== req.user._id.toString()) {
      throw ApiError.forbidden(
        'Forbidden: You do not have permission to modify or access this resource.'
      );
    }

    // Attach resolved resource to req for controller reuse
    req.resource = resource;
    next();
  });
};

/**
 * Strict Login Rate Limiter
 * Enforces 5 failed/total login attempts per 15 minutes to prevent brute-force attacks.
 */
export const loginRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many login attempts. For security reasons, please try again in 15 minutes.'
});
