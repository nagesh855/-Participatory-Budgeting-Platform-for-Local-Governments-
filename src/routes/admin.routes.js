import { Router } from 'express';
import {
  // User management
  listUsers,
  updateUser,
  // Budget cycles (admin)
  createBudgetCycle,
  updateBudgetCycle,
  transitionCycleStatus,
  // Budget cycles (public)
  listBudgetCycles,
  getBudgetCycle,
  // Audit logs
  listAuditLogs,
  // Categories (admin)
  createCategory,
  updateCategory,
  deleteCategory,
  // Categories (public)
  listCategories,
  // Settings
  getSettings,
  upsertSettings
} from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  updateUserSchema,
  createBudgetCycleSchema,
  updateBudgetCycleSchema,
  transitionCycleStatusSchema,
  categorySchema,
  updateCategorySchema,
  upsertSettingsSchema
} from '../validators/admin.validators.js';

const router = Router();

// ═══════════════════════════════════════════════════════
// PUBLIC ROUTES (no auth required)
// ═══════════════════════════════════════════════════════

/**
 * @swagger
 * tags:
 *   - name: Budget Cycles
 *     description: Public budget cycle information endpoints
 *   - name: Categories
 *     description: Public category listing
 *   - name: Admin - Users
 *     description: Admin user management
 *   - name: Admin - Budget Cycles
 *     description: Admin budget cycle management
 *   - name: Admin - Audit
 *     description: Admin audit log access
 *   - name: Admin - Categories
 *     description: Admin category management
 *   - name: Admin - Settings
 *     description: Admin system settings
 */

// Public: Budget Cycles
router.get('/budget-cycles', listBudgetCycles);
router.get('/budget-cycles/:id', getBudgetCycle);

// Public: Categories
router.get('/categories', listCategories);

// ═══════════════════════════════════════════════════════
// ADMIN-ONLY ROUTES
// ═══════════════════════════════════════════════════════

const adminOnly = [authenticate, authorize('admin')];

// User Management
router.get('/admin/users', ...adminOnly, listUsers);
router.patch('/admin/users/:id', ...adminOnly, validate(updateUserSchema), updateUser);

// Budget Cycle Management
router.post('/admin/budget-cycles', ...adminOnly, validate(createBudgetCycleSchema), createBudgetCycle);
router.patch('/admin/budget-cycles/:id', ...adminOnly, validate(updateBudgetCycleSchema), updateBudgetCycle);
router.patch(
  '/admin/budget-cycles/:id/status',
  ...adminOnly,
  validate(transitionCycleStatusSchema),
  transitionCycleStatus
);

// Audit Logs
router.get('/admin/audit-logs', ...adminOnly, listAuditLogs);

// Category Management
router.post('/admin/categories', ...adminOnly, validate(categorySchema), createCategory);
router.patch('/admin/categories/:id', ...adminOnly, validate(updateCategorySchema), updateCategory);
router.delete('/admin/categories/:id', ...adminOnly, deleteCategory);

// System Settings
router.get('/admin/settings', ...adminOnly, getSettings);
router.put('/admin/settings', ...adminOnly, validate(upsertSettingsSchema), upsertSettings);

export default router;
