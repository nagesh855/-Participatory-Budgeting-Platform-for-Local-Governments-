/**
 * Custom Operational Error Class
 * Used to distinguish trusted operational errors from unexpected programming bugs.
 */
export class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP status code
   * @param {string} message - Error description
   * @param {Array} [errors=[]] - Array of specific error details (e.g. validation issues)
   * @param {string} [stack=''] - Optional stack trace override
   */
  constructor(statusCode, message = 'Something went wrong', errors = [], stack = '') {
    super(message);
    this.statusCode = statusCode;
    this.success = false;
    this.errors = errors;
    this.isOperational = true;

    if (stack) {
      this.stack = stack;
    } else {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  // Pre-configured static convenience methods
  static badRequest(msg = 'Bad Request', errors = []) {
    return new ApiError(400, msg, errors);
  }

  static unauthorized(msg = 'Unauthorized access', errors = []) {
    return new ApiError(401, msg, errors);
  }

  static forbidden(msg = 'Forbidden: Access denied', errors = []) {
    return new ApiError(403, msg, errors);
  }

  static notFound(msg = 'Resource not found', errors = []) {
    return new ApiError(404, msg, errors);
  }

  static conflict(msg = 'Resource conflict', errors = []) {
    return new ApiError(409, msg, errors);
  }

  static tooManyRequests(msg = 'Too many requests. Please try again later.', errors = []) {
    return new ApiError(429, msg, errors);
  }

  static unprocessable(msg = 'Unprocessable Entity', errors = []) {
    return new ApiError(422, msg, errors);
  }

  static internal(msg = 'Internal server error', errors = []) {
    return new ApiError(500, msg, errors);
  }
}
