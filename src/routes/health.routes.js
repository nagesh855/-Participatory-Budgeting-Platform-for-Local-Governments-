import { Router } from 'express';
import { getHealth } from '../controllers/health.controller.js';

const router = Router();

/**
 * @swagger
 * /health:
 *   get:
 *     summary: System Health and Diagnostic Check
 *     description: Returns the operational health status of the application, process uptime, memory footprint, and MongoDB connection state.
 *     tags:
 *       - System
 *     responses:
 *       200:
 *         description: System is completely healthy and operational.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StandardResponse'
 *       503:
 *         description: System is experiencing degraded connectivity (e.g. database down).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/StandardResponse'
 */
router.get('/', getHealth);

export default router;
