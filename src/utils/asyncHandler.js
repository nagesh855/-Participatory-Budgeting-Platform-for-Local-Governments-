/**
 * Wraps async route handlers to catch uncaught promises and route them to Express next()
 * @param {Function} fn - Async controller function (req, res, next)
 * @returns {import('express').RequestHandler}
 */
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
