import Joi from 'joi';

/**
 * Create a top-level comment on a proposal
 */
export const createCommentSchema = Joi.object({
  body: Joi.string().trim().min(2).max(2000).required()
    .messages({
      'string.empty': 'Comment content cannot be empty.',
      'string.min': 'Comment must be at least 2 characters long.',
      'string.max': 'Comment cannot exceed 2000 characters.'
    })
});

/**
 * Reply to an existing comment (single nesting level)
 */
export const replyCommentSchema = Joi.object({
  body: Joi.string().trim().min(2).max(2000).required()
    .messages({
      'string.empty': 'Reply content cannot be empty.',
      'string.min': 'Reply must be at least 2 characters long.',
      'string.max': 'Reply cannot exceed 2000 characters.'
    })
});

/**
 * Edit a comment (author, within edit window)
 */
export const editCommentSchema = Joi.object({
  body: Joi.string().trim().min(2).max(2000).required()
    .messages({
      'string.empty': 'Comment content cannot be empty.',
      'string.min': 'Comment must be at least 2 characters long.',
      'string.max': 'Comment cannot exceed 2000 characters.'
    })
});

/**
 * Report a comment
 */
export const reportCommentSchema = Joi.object({
  reason: Joi.string().trim().min(1).max(500).required()
    .messages({
      'string.empty': 'Report reason is required.',
      'string.min': 'Report reason cannot be empty.',
      'string.max': 'Reason cannot exceed 500 characters.'
    })
});

/**
 * Resolve / dismiss a report (official/admin)
 */
export const resolveReportSchema = Joi.object({
  action: Joi.string().valid('resolved', 'dismissed').required()
    .messages({
      'any.only': 'Action must be either "resolved" or "dismissed".'
    }),
  hideComment: Joi.boolean().default(false)
    .description('If true and action is resolved, the reported comment will be hidden.'),
  restoreComment: Joi.boolean().default(false)
    .description('If true and action is dismissed, the reported comment will be restored to visible.'),
  commentStatus: Joi.string().valid('visible', 'hidden', 'removed')
    .description('Explicit status override for the comment.')
});
