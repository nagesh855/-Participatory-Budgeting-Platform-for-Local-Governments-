import { User, BudgetCycle, AuditLog, Category, SystemSetting } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { paginate, buildQuery, formatPaginationMeta } from '../utils/pagination.js';

/**
 * Valid status-transition map for budget cycles (state machine)
 * Key = current status, Value = array of permitted next statuses
 */
const CYCLE_TRANSITIONS = {
  draft: ['proposal_open'],
  proposal_open: ['review'],
  review: ['voting'],
  voting: ['tallying'],
  tallying: ['funded'],
  funded: ['implementation'],
  implementation: ['closed'],
  closed: []
};

/**
 * Fields that are locked once voting begins
 */
const VOTING_LOCKED_FIELDS = [
  'votingMethod',
  'votingConfig',
  'votingWindow',
  'totalBudget'
];

class AdminService {
  // ─────────────────────────────────────────
  // USER MANAGEMENT
  // ─────────────────────────────────────────

  /**
   * List users with search, filtering, and pagination
   * @param {object} queryParams - req.query
   */
  async listUsers(queryParams) {
    const { page, limit, skip, sort } = buildQuery(queryParams, {
      allowedSortFields: ['name', 'email', 'role', 'status', 'createdAt', 'lastLoginAt'],
      defaultSort: '-createdAt'
    });

    const filter = {};

    if (queryParams.role) {
      filter.role = queryParams.role;
    }
    if (queryParams.status) {
      filter.status = queryParams.status;
    }
    if (typeof queryParams.isResidencyVerified !== 'undefined') {
      filter.isResidencyVerified = queryParams.isResidencyVerified === 'true';
    }
    if (queryParams.search) {
      const regex = new RegExp(queryParams.search, 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const [total, data] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select('-password -refreshTokens -passwordResetToken -passwordResetExpires')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean()
    ]);

    return { data, meta: formatPaginationMeta(total, page, limit) };
  }

  /**
   * Update a user's role or status
   * Prevents an admin from demoting or suspending themselves.
   * @param {string} targetId - User to update
   * @param {object} updates - { role?, status?, isResidencyVerified? }
   * @param {object} actorUser - Authenticated admin
   * @param {{ ip: string, userAgent: string }} requestMeta
   */
  async updateUser(targetId, updates, actorUser, requestMeta) {
    if (targetId.toString() === actorUser._id.toString()) {
      throw ApiError.forbidden('An admin cannot modify their own role or status.');
    }

    const target = await User.findById(targetId);
    if (!target) {
      throw ApiError.notFound('User not found.');
    }

    const before = {
      role: target.role,
      status: target.status,
      isResidencyVerified: target.isResidencyVerified
    };

    if (updates.role) target.role = updates.role;
    if (updates.status) target.status = updates.status;
    if (typeof updates.isResidencyVerified === 'boolean') {
      target.isResidencyVerified = updates.isResidencyVerified;
    }

    await target.save();

    await AuditLog.create({
      actor: actorUser._id,
      action: 'ADMIN_USER_UPDATE',
      entity: 'User',
      entityId: targetId,
      before,
      after: {
        role: target.role,
        status: target.status,
        isResidencyVerified: target.isResidencyVerified
      },
      ip: requestMeta.ip,
      userAgent: requestMeta.userAgent
    });

    const sanitized = target.toObject();
    delete sanitized.password;
    delete sanitized.refreshTokens;
    delete sanitized.passwordResetToken;
    delete sanitized.passwordResetExpires;
    return sanitized;
  }

  // ─────────────────────────────────────────
  // BUDGET CYCLES
  // ─────────────────────────────────────────

  /**
   * Create a new budget cycle
   * Validates window ordering and rejects if another active cycle exists.
   */
  async createBudgetCycle(payload, actorId) {
    const { proposalWindow, reviewWindow, votingWindow, fundingStart } = payload;

    // Window ordering validation
    if (new Date(proposalWindow.end) >= new Date(reviewWindow.start)) {
      throw ApiError.badRequest(
        'Proposal window must end before the review window starts.'
      );
    }
    if (new Date(reviewWindow.end) >= new Date(votingWindow.start)) {
      throw ApiError.badRequest(
        'Review window must end before the voting window starts.'
      );
    }
    if (fundingStart && new Date(fundingStart) <= new Date(votingWindow.end)) {
      throw ApiError.badRequest(
        'Funding start must be after the voting window ends.'
      );
    }

    // Prevent overlapping active cycles
    const activeCycle = await BudgetCycle.findOne({
      status: { $in: ['proposal_open', 'review', 'voting', 'tallying', 'funded', 'implementation'] }
    });
    if (activeCycle) {
      throw ApiError.conflict(
        `An active budget cycle already exists: "${activeCycle.title}" (${activeCycle.status}). Close it before creating a new one.`
      );
    }

    const cycle = await BudgetCycle.create({ ...payload, createdBy: actorId });
    return cycle;
  }

  /**
   * Update editable fields of a budget cycle
   * Locks certain fields once voting has started.
   */
  async updateBudgetCycle(cycleId, updates, actorUser) {
    const cycle = await BudgetCycle.findById(cycleId);
    if (!cycle) {
      throw ApiError.notFound('Budget cycle not found.');
    }

    const votingHasStarted = ['voting', 'tallying', 'funded', 'implementation', 'closed'].includes(
      cycle.status
    );

    if (votingHasStarted) {
      const lockedUpdateAttempt = VOTING_LOCKED_FIELDS.filter(f => f in updates);
      if (lockedUpdateAttempt.length > 0) {
        throw ApiError.badRequest(
          `Cannot modify locked fields once voting has started: ${lockedUpdateAttempt.join(', ')}.`
        );
      }
    }

    // Validate window ordering if windows are being updated
    const mergedProposal = updates.proposalWindow || cycle.proposalWindow;
    const mergedReview = updates.reviewWindow || cycle.reviewWindow;
    const mergedVoting = updates.votingWindow || cycle.votingWindow;

    if (new Date(mergedProposal.end) >= new Date(mergedReview.start)) {
      throw ApiError.badRequest('Proposal window must end before the review window starts.');
    }
    if (new Date(mergedReview.end) >= new Date(mergedVoting.start)) {
      throw ApiError.badRequest('Review window must end before the voting window starts.');
    }

    Object.assign(cycle, updates);
    await cycle.save();
    return cycle;
  }

  /**
   * Transition budget cycle status via state machine
   */
  async transitionCycleStatus(cycleId, newStatus, actorUser) {
    const cycle = await BudgetCycle.findById(cycleId);
    if (!cycle) {
      throw ApiError.notFound('Budget cycle not found.');
    }

    const allowed = CYCLE_TRANSITIONS[cycle.status] || [];
    if (!allowed.includes(newStatus)) {
      throw ApiError.badRequest(
        `Invalid status transition: '${cycle.status}' → '${newStatus}'. Allowed next states: [${allowed.join(', ') || 'none'}].`
      );
    }

    const previousStatus = cycle.status;
    cycle.status = newStatus;
    await cycle.save();

    await AuditLog.create({
      actor: actorUser._id,
      action: 'BUDGET_CYCLE_STATUS_TRANSITION',
      entity: 'BudgetCycle',
      entityId: cycle._id,
      before: { status: previousStatus },
      after: { status: newStatus }
    });

    return cycle;
  }

  /**
   * Get a single budget cycle by ID (public)
   */
  async getBudgetCycleById(cycleId) {
    const cycle = await BudgetCycle.findById(cycleId).populate('createdBy', 'name email role');
    if (!cycle) {
      throw ApiError.notFound('Budget cycle not found.');
    }
    return cycle;
  }

  /**
   * List budget cycles (public)
   */
  async listBudgetCycles(queryParams) {
    return paginate(BudgetCycle, {}, queryParams, {
      allowedFilterFields: ['status', 'votingMethod', 'fiscalYear'],
      allowedSortFields: ['fiscalYear', 'totalBudget', 'createdAt', 'status'],
      defaultSort: '-createdAt',
      populate: [{ path: 'createdBy', select: 'name email role' }]
    });
  }

  // ─────────────────────────────────────────
  // AUDIT LOGS
  // ─────────────────────────────────────────

  /**
   * List audit logs with filtering and pagination
   */
  async listAuditLogs(queryParams) {
    const filter = {};

    if (queryParams.actor) filter.actor = queryParams.actor;
    if (queryParams.action) filter.action = new RegExp(queryParams.action, 'i');
    if (queryParams.entity) filter.entity = queryParams.entity;

    if (queryParams.startDate || queryParams.endDate) {
      filter.createdAt = {};
      if (queryParams.startDate) filter.createdAt.$gte = new Date(queryParams.startDate);
      if (queryParams.endDate) filter.createdAt.$lte = new Date(queryParams.endDate);
    }

    return paginate(AuditLog, filter, queryParams, {
      allowedSortFields: ['action', 'entity', 'createdAt'],
      defaultSort: '-createdAt',
      populate: [{ path: 'actor', select: 'name email role' }]
    });
  }

  // ─────────────────────────────────────────
  // CATEGORIES
  // ─────────────────────────────────────────

  /**
   * Create a new category
   */
  async createCategory(payload) {
    const existing = await Category.findOne({ name: new RegExp(`^${payload.name}$`, 'i') });
    if (existing) {
      throw ApiError.conflict(`A category named "${payload.name}" already exists.`);
    }
    return Category.create(payload);
  }

  /**
   * List all categories
   */
  async listCategories(queryParams) {
    return paginate(Category, {}, queryParams, {
      allowedFilterFields: ['isActive'],
      allowedSortFields: ['name', 'createdAt'],
      defaultSort: 'name'
    });
  }

  /**
   * Update a category by ID
   */
  async updateCategory(categoryId, updates) {
    const category = await Category.findByIdAndUpdate(
      categoryId,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!category) {
      throw ApiError.notFound('Category not found.');
    }
    return category;
  }

  /**
   * Delete (soft-deactivate) a category
   */
  async deleteCategory(categoryId) {
    const category = await Category.findByIdAndUpdate(
      categoryId,
      { isActive: false },
      { new: true }
    );
    if (!category) {
      throw ApiError.notFound('Category not found.');
    }
    return category;
  }

  // ─────────────────────────────────────────
  // SYSTEM SETTINGS
  // ─────────────────────────────────────────

  /**
   * Get all system settings
   */
  async getSettings() {
    const settings = await SystemSetting.find().lean();
    // Transform to a plain key-value map for convenience
    const map = {};
    for (const s of settings) {
      map[s.key] = { value: s.value, description: s.description, updatedAt: s.updatedAt };
    }
    return { settings, map };
  }

  /**
   * Upsert settings in bulk
   * @param {Array<{key:string,value:*,description?:string}>} settingsArray
   * @param {object} actorUser
   */
  async upsertSettings(settingsArray, actorUser) {
    const ops = settingsArray.map(({ key, value, description }) => ({
      updateOne: {
        filter: { key },
        update: {
          $set: { value, updatedBy: actorUser._id, ...(description !== undefined && { description }) }
        },
        upsert: true
      }
    }));

    await SystemSetting.bulkWrite(ops);

    await AuditLog.create({
      actor: actorUser._id,
      action: 'SYSTEM_SETTINGS_UPDATE',
      entity: 'SystemSetting',
      entityId: 'bulk',
      after: settingsArray
    });

    return this.getSettings();
  }
}

export const adminService = new AdminService();
