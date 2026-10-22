import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

/**
 * Centralized Error Handling Middleware
 * Intercepts all rejected requests, translates database/JWT/framework exceptions,
 * and responds in the standardized { success: false, message, errors, stack? } shape.
 */
export const errorHandler = (err, req, res, next) => {
  let error = err;

  // 1. If not already an instance of ApiError, classify and normalize it
  if (!(error instanceof ApiError)) {
    const statusCode = error.statusCode || error.status || 500;
    let message = error.message || 'Internal Server Error';
    let errors = [];

    // Mongoose bad ObjectId / CastError
    if (error.name === 'CastError') {
      message = `Invalid ${error.path}: ${error.value}`;
      error = new ApiError(400, message);
    }
    // Mongoose Duplicate Key error
    else if (error.code === 11000) {
      const field = Object.keys(error.keyValue || {})[0] || 'field';
      const value = error.keyValue ? error.keyValue[field] : '';
      message = `Duplicate value entered for ${field}: '${value}'. Must be unique.`;
      error = new ApiError(409, message);
    }
    // Mongoose Validation Error
    else if (error.name === 'ValidationError') {
      errors = Object.values(error.errors || {}).map((val) => ({
        field: val.path,
        message: val.message
      }));
      message = 'Schema validation failed';
      error = new ApiError(400, message, errors);
    }
    // JWT Invalid Signature or Malformed Token
    else if (error.name === 'JsonWebTokenError') {
      message = 'Invalid authentication token. Authorization denied.';
      error = new ApiError(401, message);
    }
    // JWT Expired Token
    else if (error.name === 'TokenExpiredError') {
      message = 'Authentication token has expired. Please log in again.';
      error = new ApiError(401, message);
    }
    // Express JSON parser body syntax error
    else if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
      message = 'Malformed JSON in request body.';
      error = new ApiError(400, message);
    }
    // Multer file upload errors
    else if (error.name === 'MulterError') {
      if (error.code === 'LIMIT_FILE_SIZE') {
        message = 'Uploaded file exceeds the maximum allowed size limit.';
      } else {
        message = `File upload error: ${error.message}`;
      }
      error = new ApiError(400, message);
    }
    // Unhandled / generic server errors
    else {
      error = new ApiError(
        statusCode,
        env.isProduction && statusCode === 500 ? 'Internal Server Error' : message,
        [],
        err.stack
      );
    }
  }

  // 2. Prepare standardized JSON response
  const response = {
    success: false,
    message: error.message,
    errors: error.errors && error.errors.length > 0 ? error.errors : undefined,
    ...(env.isDevelopment ? { stack: error.stack } : {})
  };

  // Log server errors (5xx)
  if (error.statusCode >= 500) {
    console.error(`\x1b[31m[${req.method} ${req.originalUrl}] 500 Server Error:\x1b[0m`, err);
  }

  return res.status(error.statusCode).json(response);
};
