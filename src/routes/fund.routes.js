import { Router } from 'express';
import { allocateFunds, getBreakdown, recordExpense, getExpenses, adjustAllocation, getTransparencyReport, generateTransparencyReport, publishReport, exportReport } from '../controllers/fund.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { uploadExpenseReceipt } from '../middlewares/upload.middleware.js';
import { allocateFundsSchema, recordExpenseSchema, adjustAllocationSchema, generateReportSchema } from '../validators/fund.validators.js';

const router = Router();

// Public, read-only allocation breakdown for the dashboard and transparency views.
router.get('/funds/:cycleId/breakdown', getBreakdown);

const officialOrAdmin = [authenticate, authorize('official', 'admin')];
router.post('/funds/:cycleId/allocate', ...officialOrAdmin, validate(allocateFundsSchema), allocateFunds);
router.post('/funds/expenses', ...officialOrAdmin, uploadExpenseReceipt, validate(recordExpenseSchema), recordExpense);
router.get('/funds/expenses', getExpenses);
router.patch('/funds/allocations/:id', ...officialOrAdmin, validate(adjustAllocationSchema), adjustAllocation);
router.get('/reports/:cycleId', getTransparencyReport);
router.post('/reports/:cycleId/generate', ...officialOrAdmin, validate(generateReportSchema), generateTransparencyReport);
router.patch('/reports/:cycleId/publish', ...officialOrAdmin, publishReport);
router.get('/reports/:cycleId/export', exportReport);

export default router;
