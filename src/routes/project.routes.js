import { Router } from 'express';
import mongoose from 'mongoose';
import { Proposal, FundAllocation, Milestone, ProgressUpdate, Expense, ProjectFollower, User } from '../models/index.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { verifyAccessToken } from '../utils/token.js';

const router = Router();
const publicStatuses = ['funded', 'in_progress', 'completed'];
const publicFilter = { status: { $in: publicStatuses } };
const optionalAuthenticate = asyncHandler(async (req, _res, next) => {
  const bearer = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
  const token = bearer || req.cookies?.accessToken;
  if (token) {
    try {
      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.id);
      if (user && user.status !== 'suspended') req.user = user;
    } catch { /* Public project pages stay available when a stored token has expired. */ }
  }
  next();
});
const listProjects = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1); const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));
  const allocations = await FundAllocation.find({ status: { $ne: 'revoked' } }).select('proposal amountAllocated').lean();
  const ids = allocations.map((x) => x.proposal);
  const filter = { ...publicFilter, _id: { $in: ids } };
  if (req.query.area) filter['location.area'] = new RegExp(String(req.query.area).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (req.query.category && mongoose.isValidObjectId(req.query.category)) filter.category = req.query.category;
  if (req.query.status && publicStatuses.includes(req.query.status)) filter.status = req.query.status;
  if (req.query.search) filter.$text = { $search: String(req.query.search) };
  const [total, proposals] = await Promise.all([Proposal.countDocuments(filter), Proposal.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).populate('category', 'name icon').populate('author', 'name').lean()]);
  const projectIds = proposals.map((p) => p._id);
  const progressRows = await ProgressUpdate.aggregate([{ $match: { proposal: { $in: projectIds }, percentComplete: { $ne: null } } }, { $sort: { createdAt: -1 } }, { $group: { _id: '$proposal', progress: { $first: '$percentComplete' } } }]);
  const progressById = new Map(progressRows.map((x) => [x._id.toString(), x.progress]));
  const delayedRows = await Milestone.find({ proposal: { $in: projectIds }, $or: [{ status: { $in: ['delayed', 'blocked'] } }, { 'delayFlag.isDelayed': true }] }).select('proposal delayFlag reason').lean();
  const delayById = new Map(delayedRows.map((x) => [x.proposal.toString(), x.delayFlag?.reason || 'A milestone is delayed.']));
  const byId = new Map(allocations.map((x) => [x.proposal.toString(), x.amountAllocated]));
  const data = proposals.map((p) => ({ ...p, amountAllocated: byId.get(p._id.toString()) || 0, progress: p.status === 'completed' ? 100 : Number(progressById.get(p._id.toString()) || 0), delayFlag: { isDelayed: delayById.has(p._id.toString()), reason: delayById.get(p._id.toString()) } }));
  return new ApiResponse(200, data, 'Projects retrieved.', { page, limit, total, totalPages: Math.ceil(total / limit) }).send(res);
});
const findPublicProject = async (id) => {
  const allocation = await FundAllocation.findOne({ proposal: id, status: { $ne: 'revoked' } }).lean();
  if (!allocation) return null;
  const proposal = await Proposal.findOne({ _id: id, ...publicFilter }).populate('category', 'name icon').populate('author', 'name').lean();
  return proposal ? { ...proposal, amountAllocated: allocation.amountAllocated } : null;
};
const projectDetail = asyncHandler(async (req, res) => {
  const project = await findPublicProject(req.params.proposalId);
  if (!project) return res.status(404).json({ success: false, message: 'Funded project not found.' });
  const [milestones, updates, expenses] = await Promise.all([
    Milestone.find({ proposal: project._id }).sort({ plannedDate: 1 }).populate('linkedExpenses', 'amount vendor date receiptUrl description').lean(),
    ProgressUpdate.find({ proposal: project._id }).sort({ createdAt: -1 }).populate('author', 'name role').lean(),
    Expense.find({ proposal: project._id }).sort({ date: -1 }).lean()
  ]);
  const amountSpent = expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const isFollowing = req.user ? Boolean(await ProjectFollower.exists({ proposal: project._id, user: req.user._id })) : false;
  const latestProgress = updates.find((item) => item.percentComplete != null)?.percentComplete;
  const milestonesProgress = milestones.length ? Math.round(milestones.reduce((sum, item) => sum + Number(item.percentComplete || 0), 0) / milestones.length) : 0;
  const progress = project.status === 'completed' ? 100 : Number(latestProgress ?? milestonesProgress);
  return new ApiResponse(200, { ...project, milestones, updates, expenses, amountSpent, progress, isFollowing }, 'Project retrieved.').send(res);
});
const timeline = asyncHandler(async (req, res) => {
  const project = await findPublicProject(req.params.proposalId);
  if (!project) return res.status(404).json({ success: false, message: 'Funded project not found.' });
  const [milestones, updates] = await Promise.all([
    Milestone.find({ proposal: project._id }).sort({ plannedDate: 1 }).populate('linkedExpenses', 'amount vendor date receiptUrl description').lean(),
    ProgressUpdate.find({ proposal: project._id }).sort({ createdAt: -1 }).populate('author', 'name role').lean()
  ]);
  return new ApiResponse(200, { milestones, updates }, 'Project timeline retrieved.').send(res);
});
const follow = asyncHandler(async (req, res) => {
  const project = await findPublicProject(req.params.proposalId);
  if (!project) return res.status(404).json({ success: false, message: 'Funded project not found.' });
  await ProjectFollower.updateOne({ proposal: project._id, user: req.user._id }, { $setOnInsert: { proposal: project._id, user: req.user._id } }, { upsert: true });
  return new ApiResponse(200, { following: true }, 'You are following this project.').send(res);
});
const unfollow = asyncHandler(async (req, res) => {
  await ProjectFollower.deleteOne({ proposal: req.params.proposalId, user: req.user._id });
  return new ApiResponse(200, { following: false }, 'Project updates unfollowed.').send(res);
});
router.get('/', listProjects);
router.get('/:proposalId/timeline', timeline);
router.get('/:proposalId', optionalAuthenticate, projectDetail);
router.post('/:proposalId/follow', authenticate, follow);
router.delete('/:proposalId/follow', authenticate, unfollow);
export default router;
