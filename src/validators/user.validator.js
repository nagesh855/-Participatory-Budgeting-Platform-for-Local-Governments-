import Joi from 'joi';

export const updateProfileSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).optional(),
  phone: Joi.string().trim().allow('').optional(),
  address: Joi.object({
    line1: Joi.string().trim().allow('').optional(),
    ward: Joi.string().trim().allow('').optional(),
    area: Joi.string().trim().allow('').optional(),
    city: Joi.string().trim().allow('').optional(),
    postalCode: Joi.string().trim().allow('').optional(),
    geo: Joi.object({
      type: Joi.string().valid('Point').default('Point'),
      coordinates: Joi.array().items(Joi.number()).length(2).default([0, 0])
    }).optional()
  }).optional(),
  ageGroup: Joi.string()
    .valid('16-24', '25-39', '40-59', '60+', 'prefer_not_to_say')
    .optional(),
  gender: Joi.string().trim().allow('').optional(),
  preferredLanguage: Joi.string().trim().max(10).optional()
}).min(1); // At least one field must be provided
