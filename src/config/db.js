import mongoose from 'mongoose';
import { env } from './env.js';

let isConnected = false;
let retryCount = 0;
const MAX_RETRIES = 5;
const RETRY_INTERVAL_MS = 5000;

/**
 * Configure Mongoose settings and global event listeners
 */
const configureMongooseEvents = () => {
  mongoose.connection.on('connected', () => {
    isConnected = true;
    retryCount = 0;
    console.log('\x1b[32m%s\x1b[0m', '✅ MongoDB connection established successfully.');
  });

  mongoose.connection.on('error', (err) => {
    isConnected = false;
    console.error('\x1b[31m%s\x1b[0m', `❌ MongoDB connection error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    console.warn('\x1b[33m%s\x1b[0m', '⚠️ MongoDB connection lost/disconnected.');
  });
};

/**
 * Connect to MongoDB with retry mechanism
 * @returns {Promise<typeof mongoose>}
 */
export const connectDB = async () => {
  configureMongooseEvents();

  const options = {
    autoIndex: true,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    maxPoolSize: 20
  };

  while (retryCount < MAX_RETRIES) {
    try {
      console.log(`📡 Connecting to MongoDB (Attempt ${retryCount + 1}/${MAX_RETRIES})...`);
      const conn = await mongoose.connect(env.MONGODB_URI, options);
      return conn;
    } catch (error) {
      retryCount += 1;
      console.error(
        `❌ MongoDB initial connection failed: ${error.message}. Retrying in ${RETRY_INTERVAL_MS / 1000}s...`
      );

      if (retryCount >= MAX_RETRIES) {
        console.error('\x1b[31m%s\x1b[0m', '❌ Maximum MongoDB connection retries exceeded.');
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, RETRY_INTERVAL_MS));
    }
  }
};

/**
 * Gracefully close MongoDB connection
 * @returns {Promise<void>}
 */
export const disconnectDB = async () => {
  if (isConnected || mongoose.connection.readyState !== 0) {
    try {
      await mongoose.connection.close(false);
      isConnected = false;
      console.log('🛑 MongoDB connection closed cleanly via disconnectDB.');
    } catch (error) {
      console.error('❌ Error during MongoDB disconnection:', error);
    }
  }
};

/**
 * Health check helper for DB connection state
 * @returns {{ status: string, readyState: number, host: string, dbName: string }}
 */
export const getDBStatus = () => {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
    99: 'uninitialized'
  };

  const stateCode = mongoose.connection.readyState;
  return {
    status: states[stateCode] || 'unknown',
    readyState: stateCode,
    host: mongoose.connection.host || 'unknown',
    dbName: mongoose.connection.name || 'unknown',
    isHealthy: stateCode === 1
  };
};
