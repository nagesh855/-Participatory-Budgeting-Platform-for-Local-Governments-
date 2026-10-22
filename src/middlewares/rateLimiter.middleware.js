import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

/**
 * Custom handler to format 429 Too Many Requests response consistently
 */
const rateLimitHandler = (req, res, next, options) => {
  return res.status(options.statusCode).json({
    success: false,
    message: options.message
  });
};

/**
 * Factory function to create custom rate limiters
 */
export const createRateLimiter = ({
  windowMs = 15 * 60 * 1000,
  max = 100,
  message = 'Too many requests from this IP, please try again later.'
} = {}) => {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    statusCode: 429,
    message,
    handler: rateLimitHandler
  });
};

/**
 * Standard Global Limiter: For all public / general endpoints
 */
export const globalLimiter = createRateLimiter({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  message: 'Global rate limit exceeded. Please wait before making more requests.'
});

/**
 * Strict Auth Limiter: For login, registration, password resets
 */
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: env.AUTH_RATE_LIMIT_MAX,
  message: 'Too many authentication attempts. Please try again after 15 minutes.'
});

/**
 * Sensitive Action Limiter: For votes, allocations, budget decisions
 */
export const sensitiveActionLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 30,
  message: 'Too many sensitive transactions initiated. Please slow down.'
});

/**
 * AI Rate Limiter: For Gemini AI analysis and generation calls
 */
export const aiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: 'AI processing capacity reached for this IP. Please try again in a minute.'
});

export const identityLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many identity verification attempts. Please wait before trying again.'
});
