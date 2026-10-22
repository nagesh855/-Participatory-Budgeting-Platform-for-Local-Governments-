import Joi from 'joi';

export const submitEligibilitySchema = Joi.object({
  documentType: Joi.string()
    .valid('utility_bill', 'id_card', 'lease', 'other')
    .required()
    .messages({
      'any.only': 'Document type must be one of: utility_bill, id_card, lease, or other',
      'any.required': 'Document type is required'
    }),
  address: Joi.alternatives().try(
    Joi.object({
      line1: Joi.string().trim().required().messages({
        'string.empty': 'Address line 1 is required'
      }),
      ward: Joi.string().trim().required().messages({
        'string.empty': 'Ward is required'
      }),
      area: Joi.string().trim().required().messages({
        'string.empty': 'Area / neighborhood is required'
      }),
      city: Joi.string().trim().default('Metropolis'),
      postalCode: Joi.string().trim().allow('').optional()
    }),
    Joi.string() // in case sent as JSON string in multipart form
  ).required()
});

export const eligibilityQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  status: Joi.string().valid('pending', 'approved', 'rejected', 'expired'),
  area: Joi.string().trim(),
  startDate: Joi.date().iso(),
  endDate: Joi.date().iso(),
  sort: Joi.string().trim()
});

export const eligibilityDecisionSchema = Joi.object({
  decision: Joi.string().valid('approved', 'rejected').required().messages({
    'any.only': "Decision must be either 'approved' or 'rejected'",
    'any.required': 'Decision is required'
  }),
  note: Joi.string().trim().max(500).allow('').optional()
});
