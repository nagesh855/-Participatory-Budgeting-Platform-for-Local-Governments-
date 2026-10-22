import process from 'node:process';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getDBStatus } from '../config/db.js';
import { env } from '../config/env.js';

/**
 * Health check controller
 * Inspects Node process runtime, memory consumption, environment, and MongoDB connectivity.
 *
 * @name getHealth
 * @route GET /api/v1/health
 * @access Public
 */
export const getHealth = asyncHandler(async (req, res) => {
  const uptimeSeconds = process.uptime();
  const dbStatus = getDBStatus();

  const mem = process.memoryUsage();
  const memoryUsage = {
    rss: `${(mem.rss / 1024 / 1024).toFixed(2)} MB`,
    heapTotal: `${(mem.heapTotal / 1024 / 1024).toFixed(2)} MB`,
    heapUsed: `${(mem.heapUsed / 1024 / 1024).toFixed(2)} MB`,
    external: `${(mem.external / 1024 / 1024).toFixed(2)} MB`
  };

  const isHealthy = dbStatus.isHealthy;
  const status = isHealthy ? 'healthy' : 'degraded';

  const healthData = {
    status,
    timestamp: new Date().toISOString(),
    uptime: {
      seconds: Math.floor(uptimeSeconds),
      formatted: formatUptime(uptimeSeconds)
    },
    database: dbStatus,
    environment: env.NODE_ENV,
    version: '1.0.0',
    memory: memoryUsage
  };

  const statusCode = isHealthy ? 200 : 503;
  return new ApiResponse(
    statusCode,
    healthData,
    isHealthy ? 'System is healthy' : 'System is experiencing degraded database connectivity'
  ).send(res);
});

/**
 * Helper to convert uptime seconds to human-readable string
 * @param {number} seconds
 * @returns {string}
 */
const formatUptime = (seconds) => {
  const days = Math.floor(seconds / (3600 * 24));
  const hours = Math.floor((seconds % (3600 * 24)) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${secs}s`);

  return parts.join(' ');
};
