import { adminService } from '../services/admin.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// ─────────────────────────────────────────
// USER MANAGEMENT
// ─────────────────────────────────────────

/**
 * @swagger
 * /admin/users:
 *   get:
 *     summary: List all users with filtering and pagination (admin)
 *     tags: [Admin - Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [citizen, official, admin]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, suspended]
 *       - in: query
 *         name: isResidencyVerified
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by name or email
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Paginated list of users
 */
export const listUsers = asyncHandler(async (req, res) => {
  const { data, meta } = await adminService.listUsers(req.query);
  res.json(new ApiResponse(200, 'Users retrieved successfully.', data, meta));
});

/**
 * @swagger
 * /admin/users/{id}:
 *   patch:
 *     summary: Update user role or status (admin)
 *     tags: [Admin - Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [citizen, official, admin]
 *               status:
 *                 type: string
 *                 enum: [active, suspended]
 *               isResidencyVerified:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: User updated
 *       403:
 *         description: Cannot modify self
 *       404:
 *         description: User not found
 */
export const updateUser = asyncHandler(async (req, res) => {
  const user = await adminService.updateUser(
    req.params.id,
    req.body,
    req.user,
    { ip: req.ip, userAgent: req.headers['user-agent'] }
  );
  res.json(new ApiResponse(200, 'User updated successfully.', user));
});

// ─────────────────────────────────────────
// BUDGET CYCLES
// ─────────────────────────────────────────

/**
 * @swagger
 * /budget-cycles:
 *   get:
 *     summary: Public list of budget cycles
 *     tags: [Budget Cycles]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: fiscalYear
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: List of cycles
 */
export const listBudgetCycles = asyncHandler(async (req, res) => {
  const { data, meta } = await adminService.listBudgetCycles(req.query);
  res.json(new ApiResponse(200, 'Budget cycles retrieved successfully.', data, meta));
});

/**
 * @swagger
 * /budget-cycles/{id}:
 *   get:
 *     summary: Get a single budget cycle with current phase (public)
 *     tags: [Budget Cycles]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Budget cycle detail
 *       404:
 *         description: Not found
 */
export const getBudgetCycle = asyncHandler(async (req, res) => {
  const cycle = await adminService.getBudgetCycleById(req.params.id);
  res.json(new ApiResponse(200, 'Budget cycle retrieved.', cycle));
});

/**
 * @swagger
 * /admin/budget-cycles:
 *   post:
 *     summary: Create a new budget cycle (admin)
 *     tags: [Admin - Budget Cycles]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateBudgetCycle'
 *     responses:
 *       201:
 *         description: Budget cycle created
 */
export const createBudgetCycle = asyncHandler(async (req, res) => {
  const cycle = await adminService.createBudgetCycle(req.body, req.user._id);
  res.status(201).json(new ApiResponse(201, 'Budget cycle created successfully.', cycle));
});

/**
 * @swagger
 * /admin/budget-cycles/{id}:
 *   patch:
 *     summary: Update budget cycle (admin; locked fields after voting starts)
 *     tags: [Admin - Budget Cycles]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateBudgetCycle'
 *     responses:
 *       200:
 *         description: Updated cycle
 *       400:
 *         description: Locked field violation or window ordering error
 */
export const updateBudgetCycle = asyncHandler(async (req, res) => {
  const cycle = await adminService.updateBudgetCycle(req.params.id, req.body, req.user);
  res.json(new ApiResponse(200, 'Budget cycle updated successfully.', cycle));
});

/**
 * @swagger
 * /admin/budget-cycles/{id}/status:
 *   patch:
 *     summary: Transition budget cycle status (state machine; admin)
 *     tags: [Admin - Budget Cycles]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [draft, proposal_open, review, voting, tallying, funded, implementation, closed]
 *     responses:
 *       200:
 *         description: Status transitioned
 *       400:
 *         description: Invalid transition
 */
export const transitionCycleStatus = asyncHandler(async (req, res) => {
  const cycle = await adminService.transitionCycleStatus(req.params.id, req.body.status, req.user);
  res.json(new ApiResponse(200, `Budget cycle status updated to '${cycle.status}'.`, cycle));
});

// ─────────────────────────────────────────
// AUDIT LOGS
// ─────────────────────────────────────────

/**
 * @swagger
 * /admin/audit-logs:
 *   get:
 *     summary: List audit logs (admin)
 *     tags: [Admin - Audit]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: actor
 *         schema:
 *           type: string
 *         description: User ObjectId
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *       - in: query
 *         name: entity
 *         schema:
 *           type: string
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *     responses:
 *       200:
 *         description: Paginated audit logs
 */
export const listAuditLogs = asyncHandler(async (req, res) => {
  const { data, meta } = await adminService.listAuditLogs(req.query);
  res.json(new ApiResponse(200, 'Audit logs retrieved successfully.', data, meta));
});

// ─────────────────────────────────────────
// CATEGORIES
// ─────────────────────────────────────────

/**
 * @swagger
 * /categories:
 *   get:
 *     summary: List all categories (public)
 *     tags: [Categories]
 *     responses:
 *       200:
 *         description: List of categories
 */
export const listCategories = asyncHandler(async (req, res) => {
  const { data, meta } = await adminService.listCategories(req.query);
  res.json(new ApiResponse(200, 'Categories retrieved successfully.', data, meta));
});

/**
 * @swagger
 * /admin/categories:
 *   post:
 *     summary: Create a category (admin)
 *     tags: [Admin - Categories]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               icon:
 *                 type: string
 *     responses:
 *       201:
 *         description: Category created
 */
export const createCategory = asyncHandler(async (req, res) => {
  const category = await adminService.createCategory(req.body);
  res.status(201).json(new ApiResponse(201, 'Category created successfully.', category));
});

/**
 * @swagger
 * /admin/categories/{id}:
 *   patch:
 *     summary: Update a category (admin)
 *     tags: [Admin - Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Category updated
 */
export const updateCategory = asyncHandler(async (req, res) => {
  const category = await adminService.updateCategory(req.params.id, req.body);
  res.json(new ApiResponse(200, 'Category updated successfully.', category));
});

/**
 * @swagger
 * /admin/categories/{id}:
 *   delete:
 *     summary: Soft-delete (deactivate) a category (admin)
 *     tags: [Admin - Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Category deactivated
 */
export const deleteCategory = asyncHandler(async (req, res) => {
  const category = await adminService.deleteCategory(req.params.id);
  res.json(new ApiResponse(200, 'Category deactivated successfully.', category));
});

// ─────────────────────────────────────────
// SYSTEM SETTINGS
// ─────────────────────────────────────────

/**
 * @swagger
 * /admin/settings:
 *   get:
 *     summary: Get all system settings (admin)
 *     tags: [Admin - Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: System settings
 */
export const getSettings = asyncHandler(async (req, res) => {
  const { settings, map } = await adminService.getSettings();
  res.json(new ApiResponse(200, 'System settings retrieved.', { settings, map }));
});

/**
 * @swagger
 * /admin/settings:
 *   put:
 *     summary: Upsert system settings in bulk (admin)
 *     tags: [Admin - Settings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [settings]
 *             properties:
 *               settings:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [key, value]
 *                   properties:
 *                     key:
 *                       type: string
 *                     value: {}
 *                     description:
 *                       type: string
 *     responses:
 *       200:
 *         description: Settings updated
 */
export const upsertSettings = asyncHandler(async (req, res) => {
  const { settings, map } = await adminService.upsertSettings(req.body.settings, req.user);
  res.json(new ApiResponse(200, 'System settings updated successfully.', { settings, map }));
});
