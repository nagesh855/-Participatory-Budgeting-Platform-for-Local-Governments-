import Joi from 'joi';

const objectIdPattern = /^[a-fA-F0-9]{24}$/;
const objectId = Joi.string()
  .pattern(objectIdPattern)
  .messages({ 'string.pattern.base': '{#label} must be a valid 24-character hexadecimal MongoDB ObjectId.' });

/**
 * Auto-allocate funds from voting results
 */
export const allocateFundsSchema = Joi.object({
  dryRun: Joi.boolean().default(false)
    .description('If true, simulates allocation without saving changes to the database'),
  strategy: Joi.string().valid('skip_and_continue', 'stop').default('skip_and_continue')
    .description('Knapsack strategy: skip_and_continue fits smaller proposals; stop halts at first deficit')
});

/**
 * Record an expense against a funded proposal
 */
export const recordExpenseSchema = Joi.object({
  proposal: objectId.required()
    .messages({ 'any.required': 'Proposal ID is required to record an expense.' }),
  amount: Joi.number().positive().required()
    .messages({
      'number.positive': 'Expense amount must be a positive number greater than zero.',
      'any.required': 'Expense amount is required.'
    }),
  vendor: Joi.string().trim().min(2).max(200).required()
    .messages({
      'string.empty': 'Vendor / contractor name cannot be empty.',
      'any.required': 'Vendor / contractor name is required.'
    }),
  description: Joi.string().trim().min(3).max(1000).required()
    .messages({
      'string.empty': 'Expense description is required.',
      'any.required': 'Expense description is required.'
    }),
  date: Joi.date().iso().optional()
    .description('Date the expense was incurred. Defaults to now.'),
  receiptUrl: Joi.string().uri().allow('').optional()
});

/**
 * Adjust an allocation manually (official/admin) with mandatory justification
 */
export const adjustAllocationSchema = Joi.object({
  amountAllocated: Joi.number().min(0).optional(),
  status: Joi.string().valid('allocated', 'released', 'revoked').optional(),
  justification: Joi.string().trim().min(5).max(1000).optional(),
  note: Joi.string().trim().min(5).max(1000).optional()
})
  .or('justification', 'note')
  .messages({
    'object.missing': 'A mandatory justification or note is required for manual allocation adjustments.'
  });

/**
 * Generate transparency report snapshot
 */
export const generateReportSchema = Joi.object({
  summary: Joi.string().trim().max(1000).optional()
});
