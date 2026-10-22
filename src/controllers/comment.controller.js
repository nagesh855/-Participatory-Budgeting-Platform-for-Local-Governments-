import { commentService } from '../services/comment.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// ═══════════════════════════════════════════════════════════════════════════
//  COMMENTS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @swagger
 * /proposals/{id}/comments:
 *   post:
 *     summary: Create a top-level comment on a proposal (verified resident)
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [body]
 *             properties:
 *               body: { type: string, minLength: 2, maxLength: 2000 }
 *     responses:
 *       201:
 *         description: Comment created
 *       403:
 *         description: Not a verified resident
 */
export const createComment = asyncHandler(async (req, res) => {
  const comment = await commentService.createComment(req.params.id, req.body.body, req.user);
  return new ApiResponse(201, comment, 'Comment posted.').send(res);
});

/**
 * @swagger
 * /proposals/{id}/comments:
 *   get:
 *     summary: Get threaded, paginated comments for a proposal (sort by newest or most liked)
 *     tags: [Comments]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: ['-createdAt', 'createdAt', 'most_liked', 'newest']
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Threaded comment list
 */
export const getComments = asyncHandler(async (req, res) => {
  const { data, meta } = await commentService.getComments(req.params.id, req.query, req.user);
  return new ApiResponse(200, data, 'Comments retrieved.', meta).send(res);
});

/**
 * @swagger
 * /comments/{id}/replies:
 *   post:
 *     summary: Reply to a top-level comment (one nesting level only)
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [body]
 *             properties:
 *               body: { type: string, minLength: 2, maxLength: 2000 }
 *     responses:
 *       201:
 *         description: Reply posted
 *       400:
 *         description: Cannot reply to a reply
 */
export const replyToComment = asyncHandler(async (req, res) => {
  const reply = await commentService.createReply(req.params.id, req.body.body, req.user);
  return new ApiResponse(201, reply, 'Reply posted.').send(res);
});

/**
 * @swagger
 * /comments/{id}:
 *   patch:
 *     summary: Edit a comment (author within 15-minute edit window; sets editedAt)
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [body]
 *             properties:
 *               body: { type: string, minLength: 2, maxLength: 2000 }
 *     responses:
 *       200:
 *         description: Comment edited; editedAt timestamp set
 *       400:
 *         description: Edit window expired
 *       403:
 *         description: Not the author
 */
export const editComment = asyncHandler(async (req, res) => {
  const comment = await commentService.editComment(req.params.id, req.body.body, req.user);
  return new ApiResponse(200, comment, 'Comment updated.').send(res);
});

/**
 * @swagger
 * /comments/{id}:
 *   delete:
 *     summary: Delete a comment (author, or official/admin as a soft delete)
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Deleted (hard or soft)
 */
export const deleteComment = asyncHandler(async (req, res) => {
  const result = await commentService.deleteComment(req.params.id, req.user);
  const msg = result.softDeleted
    ? 'Comment soft-deleted (thread preserved).'
    : 'Comment deleted.';
  return new ApiResponse(200, result, msg).send(res);
});

/**
 * @swagger
 * /comments/{id}/report:
 *   post:
 *     summary: Report a comment (one report per user per comment; auto-hides at threshold)
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [reason]
 *             properties:
 *               reason: { type: string, minLength: 1, maxLength: 500 }
 *     responses:
 *       200:
 *         description: Report filed
 *       409:
 *         description: Already reported
 */
export const reportComment = asyncHandler(async (req, res) => {
  const result = await commentService.reportComment(req.params.id, req.body.reason, req.user._id);
  return new ApiResponse(200, result, 'Comment reported.').send(res);
});

/**
 * @swagger
 * /comments/{id}/like:
 *   post:
 *     summary: Toggle like on a comment
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Like toggled
 */
export const toggleLike = asyncHandler(async (req, res) => {
  const result = await commentService.toggleLike(req.params.id, req.user._id);
  const msg = result.liked ? 'Comment liked.' : 'Like removed.';
  return new ApiResponse(200, result, msg).send(res);
});

// ═══════════════════════════════════════════════════════════════════════════
//  COMMENT REPORTS (official/admin moderation)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @swagger
 * /comments/reports:
 *   get:
 *     summary: List open comment reports (official/admin)
 *     tags: [Comments - Moderation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [open, resolved, dismissed]
 *     responses:
 *       200:
 *         description: Paginated report list
 */
export const listReports = asyncHandler(async (req, res) => {
  const { data, meta } = await commentService.listReports(req.query);
  return new ApiResponse(200, data, 'Comment reports retrieved.', meta).send(res);
});

/**
 * @swagger
 * /comments/reports/{reportId}:
 *   patch:
 *     summary: Resolve or dismiss a comment report; hide or restore the comment (official/admin)
 *     tags: [Comments - Moderation]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: reportId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [action]
 *             properties:
 *               action:
 *                 type: string
 *                 enum: [resolved, dismissed]
 *               hideComment:
 *                 type: boolean
 *               restoreComment:
 *                 type: boolean
 *               commentStatus:
 *                 type: string
 *                 enum: [visible, hidden, removed]
 *     responses:
 *       200:
 *         description: Report processed
 */
export const resolveReport = asyncHandler(async (req, res) => {
  const report = await commentService.resolveReport(
    req.params.reportId,
    req.body,
    req.user
  );
  return new ApiResponse(200, report, `Report ${req.body.action || 'updated'}.`).send(res);
});
