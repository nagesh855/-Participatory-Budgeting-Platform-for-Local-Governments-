import Joi from 'joi';
import { ApiError } from '../utils/ApiError.js';

/**
 * Generic Validation Middleware using Joi
 * Validates req.body, req.params, and/or req.query against provided Joi schemas.
 * Also supports passing a direct Joi.object schema to validate req.body directly.
 *
 * @param {object} schema - Map of schemas: { body?: Joi.Schema, params?: Joi.Schema, query?: Joi.Schema } or direct Joi schema
 * @param {object} [options={}] - Joi validation options
 * @returns {import('express').RequestHandler}
 *
 * @example
 * router.post('/resource', validate({ body: createResourceSchema }), controller.create);
 * router.post('/resource', validate(createResourceSchema), controller.create);
 */
export const validate = (schema, options = {}) => {
  return (req, res, next) => {
    const normalizedSchema = Joi.isSchema(schema) ? { body: schema } : schema;
    const validParts = ['params', 'query', 'body'];
    const validationErrors = [];

    const defaultOptions = {
      abortEarly: false,
      allowUnknown: false,
      stripUnknown: true,
      ...options
    };

    for (const part of validParts) {
      if (normalizedSchema[part]) {
        const { error, value } = normalizedSchema[part].validate(req[part], defaultOptions);

        if (error) {
          error.details.forEach((detail) => {
            validationErrors.push({
              source: part,
              field: detail.path.join('.'),
              message: detail.message.replace(/['"]/g, '')
            });
          });
        } else {
          // Replace raw req data with validated and sanitized data
          req[part] = value;
        }
      }
    }

    if (validationErrors.length > 0) {
      return next(new ApiError(400, 'Request validation failed', validationErrors));
    }

    return next();
  };
};
