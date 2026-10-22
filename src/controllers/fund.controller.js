import { fundService } from '../services/fund.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// ═══════════════════════════════════════════════════════════════════════════
//  FUND ALLOCATION & EXPENSES CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @swagger
 * /funds/{cycleId}/allocate:
 *   post:
 *     summary: Auto-allocate funds from voting results in rank order (official/admin; supports dryRun=true)
 *     tags: [Funds]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               dryRun: { type: boolean, default: false }
 *               strategy: { type: string, enum: [skip_and_continue, stop], default: skip_and_continue }
 *     responses:
 *       200:
 *         description: Allocation completed or simulated
 */
export const allocateFunds = asyncHandler(async (req, res) => {
  const result = await fundService.allocateFunds(req.params.cycleId, req.body, req.user);
  const msg = result.dryRun ? 'Allocation simulation completed.' : 'Funds allocated successfully.';
  return new ApiResponse(200, result, msg).send(res);
});

/**
 * @swagger
 * /funds/{cycleId}/breakdown:
 *   get:
 *     summary: Get complete budget allocation and spending breakdown (public)
 *     tags: [Funds]
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Budget breakdown
 */
export const getBreakdown = asyncHandler(async (req, res) => {
  const result = await fundService.getBreakdown(req.params.cycleId);
  return new ApiResponse(200, result, 'Budget breakdown retrieved.').send(res);
});

/**
 * @swagger
 * /funds/expenses:
 *   post:
 *     summary: Record an expense with receipt upload (official/admin; cannot exceed allocation)
 *     tags: [Funds]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [proposal, amount, vendor, description]
 *             properties:
 *               proposal: { type: string }
 *               amount: { type: number }
 *               vendor: { type: string }
 *               description: { type: string }
 *               date: { type: string, format: date }
 *               receipt: { type: string, format: binary }
 *     responses:
 *       201:
 *         description: Expense recorded
 *       400:
 *         description: Exceeds remaining allocation or invalid proposal
 */
export const recordExpense = asyncHandler(async (req, res) => {
  const result = await fundService.recordExpense(req.body, req.file, req.user);
  return new ApiResponse(201, result, 'Expense recorded successfully.').send(res);
});

/**
 * @swagger
 * /funds/expenses:
 *   get:
 *     summary: List recorded expenses with filters and pagination (public)
 *     tags: [Funds]
 *     parameters:
 *       - in: query
 *         name: proposal
 *         schema: { type: string }
 *       - in: query
 *         name: vendor
 *         schema: { type: string }
 *       - in: query
 *         name: startDate
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: endDate
 *         schema: { type: string, format: date }
 *     responses:
 *       200:
 *         description: Expense list
 */
export const getExpenses = asyncHandler(async (req, res) => {
  const { data, meta } = await fundService.getExpenses(req.query);
  return new ApiResponse(200, data, 'Expenses retrieved.', meta).send(res);
});

/**
 * @swagger
 * /funds/allocations/{id}:
 *   patch:
 *     summary: Manually adjust an allocation with mandatory justification (official/admin)
 *     tags: [Funds]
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
 *             required: [justification]
 *             properties:
 *               amountAllocated: { type: number }
 *               status: { type: string, enum: [allocated, released, revoked] }
 *               justification: { type: string, minLength: 5 }
 *     responses:
 *       200:
 *         description: Allocation adjusted
 */
export const adjustAllocation = asyncHandler(async (req, res) => {
  const result = await fundService.adjustAllocation(req.params.id, req.body, req.user);
  return new ApiResponse(200, result, 'Allocation adjusted successfully.').send(res);
});

// ═══════════════════════════════════════════════════════════════════════════
//  REPORTS CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════

/**
 * @swagger
 * /reports/{cycleId}:
 *   get:
 *     summary: Get public transparency report for a budget cycle (only if published)
 *     tags: [Reports]
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Transparency report
 *       404:
 *         description: Report not published
 */
export const getTransparencyReport = asyncHandler(async (req, res) => {
  const result = await fundService.getTransparencyReport(req.params.cycleId, req.user);
  return new ApiResponse(200, result, 'Transparency report retrieved.').send(res);
});

/**
 * @swagger
 * /reports/{cycleId}/generate:
 *   post:
 *     summary: Build and save a transparency report snapshot (official/admin)
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       201:
 *         description: Snapshot report generated
 */
export const generateTransparencyReport = asyncHandler(async (req, res) => {
  const result = await fundService.generateTransparencyReport(req.params.cycleId, req.body, req.user);
  return new ApiResponse(201, result, 'Transparency report snapshot generated.').send(res);
});

/**
 * @swagger
 * /reports/{cycleId}/publish:
 *   patch:
 *     summary: Publish transparency report (official/admin)
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Report published
 */
export const publishReport = asyncHandler(async (req, res) => {
  const result = await fundService.publishReport(req.params.cycleId);
  return new ApiResponse(200, result, 'Transparency report published.').send(res);
});

/**
 * @swagger
 * /reports/{cycleId}/export:
 *   get:
 *     summary: Export transparency report data as CSV or JSON (public)
 *     tags: [Reports]
 *     parameters:
 *       - in: path
 *         name: cycleId
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: format
 *         schema: { type: string, enum: [csv, json], default: csv }
 *     responses:
 *       200:
 *         description: Export file
 */
export const exportReport = asyncHandler(async (req, res) => {
  const format = req.query.format || 'csv';
  const result = await fundService.exportReport(req.params.cycleId, format);

  if (result.format === 'csv') {
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    return res.status(200).send(result.data);
  }

  return new ApiResponse(200, result.data, 'Report data exported.').send(res);
});
