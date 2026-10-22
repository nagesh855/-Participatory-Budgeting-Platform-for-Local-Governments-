import Joi from 'joi';

/**
 * Validator: Update user role or status (admin)
 */
export const updateUserSchema = Joi.object({
  role: Joi.string().valid('citizen', 'official', 'admin').optional(),
  status: Joi.string().valid('active', 'suspended').optional(),
  isResidencyVerified: Joi.boolean().optional()
}).or('role', 'status', 'isResidencyVerified');

/**
 * Validator: Create a new budget cycle
 */
export const createBudgetCycleSchema = Joi.object({
  title: Joi.string().max(200).required(),
  fiscalYear: Joi.string().max(20).required(),
  totalBudget: Joi.number().min(0).required(),
  proposalWindow: Joi.object({
    start: Joi.date().iso().required(),
    end: Joi.date().iso().greater(Joi.ref('start')).required()
  }).required(),
  reviewWindow: Joi.object({
    start: Joi.date().iso().required(),
    end: Joi.date().iso().greater(Joi.ref('start')).required()
  }).required(),
  votingWindow: Joi.object({
    start: Joi.date().iso().required(),
    end: Joi.date().iso().greater(Joi.ref('start')).required()
  }).required(),
  fundingStart: Joi.date().iso().optional(),
  votingMethod: Joi.string().valid('weighted', 'ranked_choice').default('weighted'),
  votingConfig: Joi.object({
    pointsPerVoter: Joi.number().min(1).optional(),
    maxRankedChoices: Joi.number().min(1).optional(),
    minCostPerProposal: Joi.number().min(0).optional(),
    maxCostPerProposal: Joi.number().min(0).optional(),
    requireIdentityVerification: Joi.boolean().optional(),
    identityMethods: Joi.object({
      webauthn: Joi.boolean().optional(),
      faceCheck: Joi.boolean().optional(),
      aadhaar: Joi.boolean().optional(),
      otpFallback: Joi.boolean().optional()
    }).optional()
  }).optional(),
  areas: Joi.array().items(Joi.string().trim()).optional()
});

/**
 * Validator: Update budget cycle (partial)
 */
export const updateBudgetCycleSchema = Joi.object({
  title: Joi.string().max(200).optional(),
  fiscalYear: Joi.string().max(20).optional(),
  totalBudget: Joi.number().min(0).optional(),
  proposalWindow: Joi.object({
    start: Joi.date().iso().required(),
    end: Joi.date().iso().greater(Joi.ref('start')).required()
  }).optional(),
  reviewWindow: Joi.object({
    start: Joi.date().iso().required(),
    end: Joi.date().iso().greater(Joi.ref('start')).required()
  }).optional(),
  votingWindow: Joi.object({
    start: Joi.date().iso().required(),
    end: Joi.date().iso().greater(Joi.ref('start')).required()
  }).optional(),
  fundingStart: Joi.date().iso().optional().allow(null),
  votingMethod: Joi.string().valid('weighted', 'ranked_choice').optional(),
  votingConfig: Joi.object({
    pointsPerVoter: Joi.number().min(1).optional(),
    maxRankedChoices: Joi.number().min(1).optional(),
    minCostPerProposal: Joi.number().min(0).optional(),
    maxCostPerProposal: Joi.number().min(0).optional(),
    requireIdentityVerification: Joi.boolean().optional(),
    identityMethods: Joi.object({
      webauthn: Joi.boolean().optional(),
      faceCheck: Joi.boolean().optional(),
      aadhaar: Joi.boolean().optional(),
      otpFallback: Joi.boolean().optional()
    }).optional()
  }).optional(),
  areas: Joi.array().items(Joi.string().trim()).optional()
}).min(1);

/**
 * Validator: Transition budget cycle status
 */
export const transitionCycleStatusSchema = Joi.object({
  status: Joi.string()
    .valid('draft', 'proposal_open', 'review', 'voting', 'tallying', 'funded', 'implementation', 'closed')
    .required()
});

/**
 * Validator: Create or update a category
 */
export const categorySchema = Joi.object({
  name: Joi.string().max(100).required(),
  description: Joi.string().max(500).optional().allow(''),
  icon: Joi.string().max(50).optional(),
  isActive: Joi.boolean().optional()
});

/**
 * Validator: Update category (partial)
 */
export const updateCategorySchema = Joi.object({
  name: Joi.string().max(100).optional(),
  description: Joi.string().max(500).optional().allow(''),
  icon: Joi.string().max(50).optional(),
  isActive: Joi.boolean().optional()
}).min(1);

/**
 * Validator: Upsert settings (bulk key-value store)
 */
export const upsertSettingsSchema = Joi.object({
  settings: Joi.array()
    .items(
      Joi.object({
        key: Joi.string().trim().required(),
        value: Joi.alternatives()
          .try(Joi.string(), Joi.number(), Joi.boolean(), Joi.array(), Joi.object())
          .required(),
        description: Joi.string().optional().allow('')
      })
    )
    .min(1)
    .required()
});
