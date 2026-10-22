import mongoose from 'mongoose';
import {
  Comment,
  CommentReport,
  Proposal,
  Notification,
  AuditLog,
  SystemSetting
} from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildQuery, formatPaginationMeta } from '../utils/pagination.js';
import { getIO } from '../sockets/index.js';

// ─── Constants ───────────────────────────────────────────────────────────────

/** Proposal statuses that allow commenting */
const COMMENTABLE_STATUSES = ['approved', 'shortlisted', 'funded', 'in_progress', 'completed'];

/** Default edit window in minutes */
const DEFAULT_EDIT_WINDOW_MINUTES = 15;

/** Default report threshold before auto-hiding */
const DEFAULT_REPORT_THRESHOLD = 3;

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Read a numeric setting from SystemSetting with multiple key aliases.
 */
async function getSetting(keys, fallback) {
  const keyList = Array.isArray(keys) ? keys : [keys];
  const setting = await SystemSetting.findOne({ key: { $in: keyList } }).lean();
  if (setting != null && setting.value !== undefined && !isNaN(Number(setting.value))) {
    return Number(setting.value);
  }
  return fallback;
}

/**
 * Verify the proposal exists and is in a commentable status (shortlist or approved stage).
 */
async function assertCommentable(proposalId) {
  const proposal = await Proposal.findById(proposalId).select('status title cycle').lean();
  if (!proposal) throw ApiError.notFound('Proposal not found.');
  if (!COMMENTABLE_STATUSES.includes(proposal.status)) {
    throw ApiError.badRequest(
      `Comments are only allowed on proposals in the shortlist or approved stage. Current status: '${proposal.status}'.`
    );
  }
  return proposal;
}

/**
 * Emit a Socket.IO event and optionally notify the parent comment author on reply.
 */
async function emitAndNotify(comment, proposal, parentComment) {
  const proposalIdStr = (proposal?._id || proposal).toString();
  const authorIdStr = (comment.author?._id || comment.author).toString();

  // Real-time push to the proposal room
  try {
    const io = getIO();
    io.to(`proposal:${proposalIdStr}`).emit('comment:new', {
      _id: comment._id,
      commentId: comment._id,
      proposal: comment.proposal,
      proposalId: comment.proposal,
      author: comment.author,
      authorId: authorIdStr,
      parent: comment.parent,
      parentId: comment.parent,
      body: comment.body,
      status: comment.status,
      createdAt: comment.createdAt
    });
  } catch {
    // Gracefully ignore if Socket.IO is not initialized
  }

  // Notify parent comment author on reply
  if (parentComment) {
    const parentAuthorIdStr = (parentComment.author?._id || parentComment.author).toString();
    if (parentAuthorIdStr !== authorIdStr) {
      const proposalTitle =
        typeof proposal === 'object' && proposal?.title ? proposal.title : 'a proposal';

      const notification = await Notification.create({
        user: parentComment.author,
        type: 'comment_reply',
        title: 'New Reply to Your Comment',
        message: `Someone replied to your comment on "${proposalTitle}".`,
        link: `/proposals/${comment.proposal}#comment-${comment._id}`,
        meta: {
          commentId: comment._id,
          proposalId: comment.proposal,
          parentId: parentComment._id
        }
      });

      try {
        const io = getIO();
        io.to(`user:${parentAuthorIdStr}`).emit('notification:new', notification);
      } catch {
        // Gracefully ignore if Socket.IO is not initialized
      }
    }
  }
}

/**
 * Auto-hide a comment if its reportCount reaches the threshold from settings.
 */
async function autoHideIfThreshold(comment) {
  const threshold = await getSetting(
    ['comment_report_threshold', 'commentReportThreshold', 'report_threshold', 'reportThreshold'],
    DEFAULT_REPORT_THRESHOLD
  );

  if (comment.reportCount >= threshold && comment.status === 'visible') {
    await Comment.findByIdAndUpdate(comment._id, { status: 'hidden' });
    comment.status = 'hidden';
    return true;
  }
  return false;
}

// ─── Service Class ───────────────────────────────────────────────────────────

class CommentService {
  // ── CREATE TOP-LEVEL COMMENT ───────────────────────────────────────────────

  /**
   * Create a top-level comment on a proposal.
   * Only verified residents may comment.
   */
  async createComment(proposalId, body, author) {
    if (!author.isResidencyVerified) {
      throw ApiError.forbidden('Only verified residents may comment on proposals.');
    }

    const proposal = await assertCommentable(proposalId);

    const comment = await Comment.create({
      proposal: proposalId,
      author: author._id,
      body,
      parent: null
    });

    // Atomic increment of proposal.commentsCount
    await Proposal.findByIdAndUpdate(proposalId, { $inc: { commentsCount: 1 } });

    await emitAndNotify(comment, proposal, null);

    return comment.populate('author', 'name role');
  }

  // ── CREATE REPLY ───────────────────────────────────────────────────────────

  /**
   * Reply to an existing top-level comment.
   * Only one nesting level is allowed (replies to top-level comments).
   */
  async createReply(parentCommentId, body, author) {
    if (!author.isResidencyVerified) {
      throw ApiError.forbidden('Only verified residents may reply to comments.');
    }

    const parentComment = await Comment.findById(parentCommentId);
    if (!parentComment) throw ApiError.notFound('Parent comment not found.');

    if (parentComment.status !== 'visible') {
      throw ApiError.badRequest('Cannot reply to a hidden or removed comment.');
    }

    // Enforce single nesting level: reject reply-to-reply
    if (parentComment.parent) {
      throw ApiError.badRequest(
        'Replies are limited to one nesting level. You cannot reply to a reply — reply to the original comment instead.'
      );
    }

    const proposal = await assertCommentable(parentComment.proposal);

    const reply = await Comment.create({
      proposal: parentComment.proposal,
      author: author._id,
      body,
      parent: parentCommentId
    });

    // Atomic increment of proposal.commentsCount
    await Proposal.findByIdAndUpdate(parentComment.proposal, { $inc: { commentsCount: 1 } });

    await emitAndNotify(reply, proposal, parentComment);

    return reply.populate('author', 'name role');
  }

  // ── EDIT COMMENT ───────────────────────────────────────────────────────────

  /**
   * Edit a comment. Only the author, within 15 minutes (or settings window).
   * Sets editedAt timestamp.
   */
  async editComment(commentId, newBody, currentUser) {
    const comment = await Comment.findById(commentId);
    if (!comment) throw ApiError.notFound('Comment not found.');

    if (comment.author.toString() !== currentUser._id.toString()) {
      throw ApiError.forbidden('Only the comment author may edit this comment.');
    }

    if (comment.status !== 'visible') {
      throw ApiError.badRequest('Cannot edit a hidden or removed comment.');
    }

    // Edit window check (default 15 minutes)
    const editWindowMinutes = await getSetting(
      ['comment_edit_window_minutes', 'commentEditWindowMinutes', 'edit_window_minutes', 'editWindowMinutes'],
      DEFAULT_EDIT_WINDOW_MINUTES
    );
    const elapsedMinutes = (Date.now() - comment.createdAt.getTime()) / (1000 * 60);
    if (elapsedMinutes > editWindowMinutes) {
      throw ApiError.badRequest(
        `The edit window of ${editWindowMinutes} minutes has expired. Comments can no longer be modified.`
      );
    }

    comment.body = newBody;
    comment.editedAt = new Date();
    await comment.save();

    return comment.populate('author', 'name role');
  }

  // ── DELETE COMMENT ─────────────────────────────────────────────────────────

  /**
   * Delete a comment.
   * - Author: hard-deletes if no replies, otherwise soft-deletes (status = 'removed').
   * - Official/Admin: soft-deletes (status = 'removed').
   * Increments/decrements proposal.commentsCount safely.
   */
  async deleteComment(commentId, currentUser) {
    const comment = await Comment.findById(commentId);
    if (!comment) throw ApiError.notFound('Comment not found.');

    if (comment.status === 'removed') {
      throw ApiError.badRequest('Comment has already been removed.');
    }

    const isAuthor = comment.author.toString() === currentUser._id.toString();
    const isPrivileged = ['official', 'admin'].includes(currentUser.role);

    if (!isAuthor && !isPrivileged) {
      throw ApiError.forbidden('Only the comment author or a moderator may delete this comment.');
    }

    // Check for replies
    const replyCount = await Comment.countDocuments({ parent: commentId });

    if (isPrivileged || replyCount > 0) {
      // Soft delete — preserve thread integrity
      comment.status = 'removed';
      comment.body = '[This comment has been removed]';
      await comment.save();
    } else {
      // Hard delete
      await comment.deleteOne();
    }

    // Decrement proposal.commentsCount safely (never below 0)
    await Proposal.updateOne(
      { _id: comment.proposal, commentsCount: { $gt: 0 } },
      { $inc: { commentsCount: -1 } }
    );

    // Audit log if deleted by moderator
    if (isPrivileged) {
      await AuditLog.create({
        actor: currentUser._id,
        action: 'COMMENT_MODERATED_DELETE',
        entity: 'Comment',
        entityId: comment._id,
        after: { status: 'removed', commentId: comment._id }
      });
    }

    return { deleted: true, softDeleted: replyCount > 0 || isPrivileged };
  }

  // ── LIST COMMENTS (threaded, paginated, sorted) ───────────────────────────

  /**
   * Get threaded comments for a proposal with pagination.
   * Supports sorting by newest (default) or most liked.
   * Returns top-level comments with nested replies.
   */
  async getComments(proposalId, queryParams = {}, currentUser = null) {
    const sortParam = (queryParams.sort || '').toString().toLowerCase();
    const isLikesSort = [
      'most_liked',
      'mostliked',
      '-likescount',
      'likescount',
      '-likes',
      'likes'
    ].includes(sortParam);

    const { page, limit, skip } = buildQuery(queryParams, {
      defaultLimit: 10,
      maxLimit: 50
    });

    const proposalObjectId = mongoose.Types.ObjectId.isValid(proposalId)
      ? new mongoose.Types.ObjectId(proposalId)
      : proposalId;

    const filter = { proposal: proposalId, parent: null };
    const aggFilter = { proposal: proposalObjectId, parent: null };
    if (queryParams.status) {
      filter.status = queryParams.status;
      aggFilter.status = queryParams.status;
    }

    let topLevelComments = [];
    let total = 0;

    if (isLikesSort) {
      total = await Comment.countDocuments(filter);

      topLevelComments = await Comment.aggregate([
        { $match: aggFilter },
        {
          $addFields: {
            likesCount: { $size: { $ifNull: ['$likes', []] } }
          }
        },
        {
          $sort: { likesCount: -1, createdAt: -1 }
        },
        { $skip: skip },
        { $limit: limit },
        {
          $lookup: {
            from: 'users',
            localField: 'author',
            foreignField: '_id',
            as: 'author',
            pipeline: [{ $project: { name: 1, role: 1 } }]
          }
        },
        {
          $unwind: { path: '$author', preserveNullAndEmptyArrays: true }
        }
      ]);
    } else {
      const sortOrder = ['createdat', 'oldest'].includes(sortParam) ? 1 : -1;
      const mongoSort = { createdAt: sortOrder };

      const [count, comments] = await Promise.all([
        Comment.countDocuments(filter),
        Comment.find(filter)
          .sort(mongoSort)
          .skip(skip)
          .limit(limit)
          .populate('author', 'name role')
          .lean()
      ]);

      total = count;
      topLevelComments = comments.map((c) => ({
        ...c,
        likesCount: Array.isArray(c.likes) ? c.likes.length : 0
      }));
    }

    // Fetch replies for these top-level comments
    const topIds = topLevelComments.map((c) => c._id);
    const replies = await Comment.find({
      parent: { $in: topIds }
    })
      .sort({ createdAt: 1 })
      .populate('author', 'name role')
      .lean();

    const replyMap = {};
    for (const r of replies) {
      const parentKey = r.parent.toString();
      if (!replyMap[parentKey]) replyMap[parentKey] = [];
      replyMap[parentKey].push({
        ...r,
        likesCount: Array.isArray(r.likes) ? r.likes.length : 0,
        isLikedByMe: currentUser
          ? Array.isArray(r.likes) && r.likes.some((id) => id.toString() === currentUser._id.toString())
          : false
      });
    }

    // Attach replies to their parent
    const threaded = topLevelComments.map((c) => ({
      ...c,
      likesCount: Array.isArray(c.likes) ? c.likes.length : (c.likesCount || 0),
      isLikedByMe: currentUser
        ? Array.isArray(c.likes) && c.likes.some((id) => id.toString() === currentUser._id.toString())
        : false,
      replies: replyMap[c._id.toString()] || []
    }));

    return { data: threaded, meta: formatPaginationMeta(total, page, limit) };
  }

  // ── REPORT COMMENT ─────────────────────────────────────────────────────────

  /**
   * Report a comment. One report per user per comment; reason required.
   * Auto-hides the comment when reportCount reaches the threshold from settings.
   */
  async reportComment(commentId, reason, reporterId) {
    const comment = await Comment.findById(commentId);
    if (!comment) throw ApiError.notFound('Comment not found.');

    if (comment.status !== 'visible') {
      throw ApiError.badRequest('This comment is already hidden or removed.');
    }

    // Enforce one report per user per comment
    const existing = await CommentReport.findOne({
      comment: commentId,
      reportedBy: reporterId
    });
    if (existing) {
      throw ApiError.conflict('You have already reported this comment.');
    }

    await CommentReport.create({
      comment: commentId,
      reportedBy: reporterId,
      reason
    });

    // Atomic increment of reportCount
    const updated = await Comment.findByIdAndUpdate(
      commentId,
      { $inc: { reportCount: 1 } },
      { new: true }
    );

    // Auto-hide check
    const wasHidden = await autoHideIfThreshold(updated);

    return { reported: true, autoHidden: wasHidden, reportCount: updated.reportCount };
  }

  // ── LIKE / UNLIKE TOGGLE ──────────────────────────────────────────────────

  /**
   * Toggle like on a comment.
   */
  async toggleLike(commentId, userId) {
    const comment = await Comment.findById(commentId);
    if (!comment) throw ApiError.notFound('Comment not found.');

    if (comment.status !== 'visible') {
      throw ApiError.badRequest('Cannot like a hidden or removed comment.');
    }

    const userIdStr = userId.toString();
    const alreadyLiked = comment.likes.some((id) => id.toString() === userIdStr);

    if (alreadyLiked) {
      comment.likes = comment.likes.filter((id) => id.toString() !== userIdStr);
    } else {
      comment.likes.push(userId);
    }

    await comment.save();

    return {
      liked: !alreadyLiked,
      likesCount: comment.likes.length
    };
  }

  // ── LIST REPORTS (official/admin) ──────────────────────────────────────────

  /**
   * List comment reports (defaults to open) with pagination.
   */
  async listReports(queryParams = {}) {
    const { page, limit, skip, sort } = buildQuery(queryParams, {
      allowedSortFields: ['createdAt', 'status'],
      defaultSort: '-createdAt'
    });

    const filter = {};
    if (queryParams.status) {
      filter.status = queryParams.status;
    } else {
      filter.status = 'open';
    }

    const [total, data] = await Promise.all([
      CommentReport.countDocuments(filter),
      CommentReport.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'comment',
          select: 'body author proposal status reportCount createdAt',
          populate: [
            { path: 'author', select: 'name email role' },
            { path: 'proposal', select: 'title' }
          ]
        })
        .populate('reportedBy', 'name email role')
        .populate('resolvedBy', 'name role')
        .lean()
    ]);

    return { data, meta: formatPaginationMeta(total, page, limit) };
  }

  // ── RESOLVE OR DISMISS REPORT (official/admin) ─────────────────────────────

  /**
   * Resolve or dismiss a report. Optionally hide or restore the comment.
   */
  async resolveReport(reportId, payloadOrAction, hideCommentOrModerator, moderatorUser) {
    let action;
    let hideComment = false;
    let restoreComment = false;
    let commentStatus = null;
    let moderator;

    if (typeof payloadOrAction === 'object' && payloadOrAction !== null) {
      action = payloadOrAction.action;
      hideComment = Boolean(payloadOrAction.hideComment);
      restoreComment = Boolean(payloadOrAction.restoreComment);
      commentStatus = payloadOrAction.commentStatus || null;
      moderator = hideCommentOrModerator;
    } else {
      action = payloadOrAction;
      hideComment = Boolean(hideCommentOrModerator);
      moderator = moderatorUser;
    }

    const report = await CommentReport.findById(reportId);
    if (!report) throw ApiError.notFound('Report not found.');

    if (report.status !== 'open') {
      throw ApiError.badRequest(`This report has already been ${report.status}.`);
    }

    report.status = action; // 'resolved' or 'dismissed'
    report.resolvedBy = moderator._id;
    await report.save();

    let commentStatusUpdated = null;
    const comment = await Comment.findById(report.comment);

    if (comment) {
      if (action === 'resolved') {
        if (hideComment || commentStatus === 'hidden') {
          comment.status = 'hidden';
          await comment.save();
          commentStatusUpdated = 'hidden';
        }
      } else if (action === 'dismissed') {
        if (restoreComment || commentStatus === 'visible' || comment.status === 'hidden') {
          comment.status = 'visible';
          await comment.save();
          commentStatusUpdated = 'visible';
        }
      }
    }

    // Write audit log
    await AuditLog.create({
      actor: moderator._id,
      action: `COMMENT_REPORT_${action.toUpperCase()}`,
      entity: 'CommentReport',
      entityId: report._id,
      after: {
        reportStatus: report.status,
        commentId: report.comment,
        commentStatus: commentStatusUpdated
      }
    });

    return report.populate([
      { path: 'comment', select: 'body status reportCount' },
      { path: 'resolvedBy', select: 'name role' }
    ]);
  }
}

export const commentService = new CommentService();
