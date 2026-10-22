import { ApiError } from '../utils/ApiError.js';

/**
 * 404 Not Found Middleware
 * Intercepts requests to undefined paths and forwards a standardized ApiError.
 */
export const notFound = (req, res, next) => {
  next(ApiError.notFound(`Route not found - ${req.method} ${req.originalUrl}`));
};
