import Joi from 'joi';

export const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    'string.empty': 'Name is required',
    'string.min': 'Name must be at least 2 characters long'
  }),
  email: Joi.string().trim().email().required().messages({
    'string.empty': 'Email is required',
    'string.email': 'Please enter a valid email address'
  }),
  password: Joi.string()
    .min(8)
    .max(128)
    .required()
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .messages({
      'string.empty': 'Password is required',
      'string.min': 'Password must be at least 8 characters long',
      'string.pattern.base':
        'Password must contain at least one uppercase letter, one lowercase letter, and one number'
    }),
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
  preferredLanguage: Joi.string().trim().default('en').optional()
});

export const loginSchema = Joi.object({
  email: Joi.string().trim().email().required().messages({
    'string.empty': 'Email is required',
    'string.email': 'Invalid email format'
  }),
  password: Joi.string().required().messages({
    'string.empty': 'Password is required'
  })
});

export const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().optional()
});

export const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required().messages({
    'string.empty': 'Current password is required'
  }),
  newPassword: Joi.string()
    .min(8)
    .max(128)
    .required()
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .messages({
      'string.empty': 'New password is required',
      'string.min': 'New password must be at least 8 characters long',
      'string.pattern.base':
        'Password must contain at least one uppercase letter, one lowercase letter, and one number'
    })
});

export const forgotPasswordSchema = Joi.object({
  email: Joi.string().trim().email().required().messages({
    'string.empty': 'Email is required',
    'string.email': 'Invalid email format'
  })
});

export const resetPasswordParamsSchema = Joi.object({
  token: Joi.string().required().messages({
    'string.empty': 'Reset token in URL is required'
  })
});

export const resetPasswordBodySchema = Joi.object({
  password: Joi.string()
    .min(8)
    .max(128)
    .required()
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .messages({
      'string.empty': 'New password is required',
      'string.min': 'Password must be at least 8 characters long',
      'string.pattern.base':
        'Password must contain at least one uppercase letter, one lowercase letter, and one number'
    })
});
