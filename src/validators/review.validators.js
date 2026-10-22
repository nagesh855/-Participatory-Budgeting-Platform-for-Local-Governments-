import Joi from 'joi';

const objectId = Joi.string()
  .pattern(/^[a-fA-F0-9]{24}$/)
  .messages({ 'string.pattern.base': '{#label} must be a valid MongoDB ObjectId.' });

// ─── REVIEWS ────────────────────────────────────────────────────────────────

/**
 * Assign one or more reviewers to a proposal
 */
export const assignReviewersSchema = Joi.object({
  reviewerIds: Joi.array()
    .items(objectId.required())
    .min(1)
    .max(5)
    .required()
    .messages({ 'array.min': 'At least one reviewer must be assigned.' })
});

/**
 * Submit feasibility assessment
 */
export const feasibilitySchema = Joi.object({
  score: Joi.number().min(0).max(100).required(),
  technical: Joi.string().trim().max(2000).optional().allow(''),
  legal: Joi.string().trim().max(2000).optional().allow(''),
  costNotes: Joi.string().trim().max(2000).optional().allow('')
});

/**
 * Render a review decision
 */
export const reviewDecisionSchema = Joi.object({
  decision: Joi.string()
    .valid('approved', 'rejected', 'changes_requested')
    .required(),
  note: Joi.string().trim().min(10).max(2000).required()
    .messages({
      'string.min': 'Decision note must be at least 10 characters.',
      'any.required': 'A decision note is mandatory.'
    })
});

/**
 * Bulk review decisions
 */
export const bulkDecisionSchema = Joi.object({
  proposalIds: Joi.array()
    .items(objectId.required())
    .min(1)
    .max(50)
    .required(),
  decision: Joi.string()
    .valid('approved', 'rejected', 'changes_requested')
    .required(),
  note: Joi.string().trim().min(10).max(2000).required()
});

// ─── SHORTLIST ──────────────────────────────────────────────────────────────

/**
 * Add a proposal to the shortlist ballot
 */
export const addToShortlistSchema = Joi.object({
  proposalId: objectId.required(),
  cycleId: objectId.required(),
  order: Joi.number().integer().min(0).optional()
});

/**
 * Reorder multiple shortlist items at once
 */
export const reorderShortlistSchema = Joi.object({
  cycleId: objectId.required(),
  items: Joi.array()
    .items(
      Joi.object({
        proposalId: objectId.required(),
        order: Joi.number().integer().min(0).required()
      })
    )
    .min(1)
    .required()
});
