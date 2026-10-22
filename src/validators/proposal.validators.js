import Joi from 'joi';

/**
 * Shared location sub-schema
 */
const locationSchema = Joi.object({
  address: Joi.string().trim().max(300).optional(),
  area: Joi.string().trim().max(100).optional(),
  geo: Joi.object({
    type: Joi.string().valid('Point').default('Point'),
    coordinates: Joi.array().items(Joi.number()).length(2).optional()
  }).optional()
});

/**
 * Validator: Create proposal (draft or submit)
 */
export const createProposalSchema = Joi.object({
  cycle: Joi.string()
    .pattern(/^[a-fA-F0-9]{24}$/)
    .required()
    .messages({ 'string.pattern.base': 'cycle must be a valid MongoDB ObjectId.' }),

  title: Joi.string().trim().min(10).max(200).required(),

  description: Joi.string().trim().min(50).max(10000).required(),

  category: Joi.string()
    .pattern(/^[a-fA-F0-9]{24}$/)
    .required()
    .messages({ 'string.pattern.base': 'category must be a valid MongoDB ObjectId.' }),

  estimatedCost: Joi.number().min(0).required(),

  location: locationSchema.optional(),

  tags: Joi.array().items(Joi.string().trim().lowercase().max(50)).max(10).optional(),

  /**
   * 'draft' saves without enforcing all business rules;
   * 'submitted' triggers full validation (cost bounds, cycle status, etc.)
   */
  submitNow: Joi.boolean().default(false)
});

/**
 * Validator: Update proposal (owner; partial)
 */
export const updateProposalSchema = Joi.object({
  title: Joi.string().trim().min(10).max(200).optional(),
  description: Joi.string().trim().min(50).max(10000).optional(),
  category: Joi.string()
    .pattern(/^[a-fA-F0-9]{24}$/)
    .optional(),
  estimatedCost: Joi.number().min(0).optional(),
  location: locationSchema.optional(),
  tags: Joi.array().items(Joi.string().trim().lowercase().max(50)).max(10).optional()
}).min(1);
