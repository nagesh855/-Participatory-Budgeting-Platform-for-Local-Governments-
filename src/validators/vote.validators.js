import Joi from 'joi';

const objectIdPattern = /^[a-fA-F0-9]{24}$/;

const objectId = Joi.string()
  .pattern(objectIdPattern)
  .messages({ 'string.pattern.base': '{#label} must be a valid 24-character hexadecimal MongoDB ObjectId.' });

/**
 * Single proposal point allocation in weighted voting
 */
const allocationItemSchema = Joi.object({
  proposal: objectId.required()
    .messages({ 'any.required': 'Proposal ID is required for each allocation.' }),
  points: Joi.number().integer().min(0).required()
    .messages({
      'number.min': 'Points allocated to a proposal cannot be negative.',
      'any.required': 'Points amount is required for each allocation.'
    })
});

/**
 * Single ranked preference in ranked-choice voting
 */
const rankingItemSchema = Joi.object({
  proposal: objectId.required()
    .messages({ 'any.required': 'Proposal ID is required for each ranking.' }),
  rank: Joi.number().integer().min(1).required()
    .messages({
      'number.min': 'Rank must be a positive integer starting from 1.',
      'any.required': 'Rank position is required for each preference.'
    })
});

/**
 * Schema for casting a ballot
 */
export const castVoteSchema = Joi.object({
  allocations: Joi.array().items(allocationItemSchema).min(1)
    .description('Used when cycle method is weighted'),
  rankings: Joi.array().items(rankingItemSchema).min(1)
    .description('Used when cycle method is ranked_choice')
})
  .or('allocations', 'rankings')
  .messages({
    'object.missing': 'Ballot submission must include either allocations (for weighted voting) or rankings (for ranked-choice voting).'
  });

/**
 * Schema for updating an existing ballot while voting is open
 */
export const updateVoteSchema = Joi.object({
  allocations: Joi.array().items(allocationItemSchema).min(1),
  rankings: Joi.array().items(rankingItemSchema).min(1)
})
  .or('allocations', 'rankings')
  .messages({
    'object.missing': 'Ballot update must include either updated allocations or updated rankings.'
  });

/**
 * Schema for verifying a ballot inclusion receipt
 */
export const verifyReceiptSchema = Joi.object({
  receiptHash: Joi.string().hex().length(64).required()
    .messages({
      'string.hex': 'Receipt hash must be a valid hexadecimal string.',
      'string.length': 'Receipt hash must be a 64-character SHA-256 hash.',
      'any.required': 'Receipt hash is required to verify ballot inclusion.'
    }),
  secret: Joi.string().optional(),
  timestamp: Joi.date().iso().optional()
});
