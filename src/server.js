import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { initSocket } from './sockets/index.js';
import { startResidencyExpiryCron } from './jobs/residencyExpiry.job.js';
import { registerCycleTransitionJob } from './jobs/cycleTransition.job.js';
import { startIdentityRetentionCron } from './jobs/identityRetention.job.js';
import { loadIdentityProviderModule } from './services/identity/providers.js';

// Catch uncaught exceptions before anything else executes
process.on('uncaughtException', (err) => {
  console.error('\x1b[31m%s\x1b[0m', '💥 UNCAUGHT EXCEPTION! Shutting down immediately...');
  console.error(err.name, err.message, err.stack);
  process.exit(1);
});

// Create HTTP server instance
const httpServer = http.createServer(app);

// Initialize WebSockets
initSocket(httpServer);

let server;

/**
 * Boots the application server
 */
const startServer = async () => {
  try {
    // Provider adapters are injected at boot so raw biometric/Aadhaar data stays outside this app's persistence layer.
    await loadIdentityProviderModule(env.IDENTITY_PROVIDER_MODULE);

    // 1. Establish MongoDB connection
    await connectDB();

    // 2. Start HTTP & WebSocket listener
    server = httpServer.listen(env.PORT, () => {
      console.log('====================================================');
      console.log(`🚀 PB Platform Backend running in [${env.NODE_ENV}] mode`);
      console.log(`📡 Server listening on: http://localhost:${env.PORT}`);
      console.log(`📖 Swagger API Docs:   http://localhost:${env.PORT}/api/v1/docs`);
      console.log(`🩺 Health check:       http://localhost:${env.PORT}/api/v1/health`);
      console.log('====================================================');
    });

    // 3. Initialize background scheduled cron jobs
    if (!env.isTest) {
      startResidencyExpiryCron();
      registerCycleTransitionJob();
      startIdentityRetentionCron();
    }
  } catch (error) {
    console.error('❌ Failed to boot server:', error.message);
    process.exit(1);
  }
};

startServer();

/**
 * Graceful termination handler
 * @param {string} signal
 */
const gracefulShutdown = (signal) => {
  console.log(`\n🛑 Received ${signal}. Initiating graceful shutdown...`);

  if (server) {
    server.close(async () => {
      console.log('🔒 HTTP server closed.');
      await disconnectDB();
      console.log('👋 Process terminated gracefully.');
      process.exit(0);
    });

    // Force exit if shutdown takes too long (e.g. stalled connections)
    setTimeout(() => {
      console.error('⚠️ Could not close connections in time, forcefully shutting down.');
      process.exit(1);
    }, 10000);
  } else {
    process.exit(0);
  }
};

// Handle unhandled Promise rejections
process.on('unhandledRejection', (err) => {
  console.error('\x1b[31m%s\x1b[0m', '💥 UNHANDLED REJECTION! Initiating shutdown...');
  console.error(err);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
});

// OS signal listeners
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
