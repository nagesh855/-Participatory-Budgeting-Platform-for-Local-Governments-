import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { verifyAccessToken } from '../utils/token.js';
import { User } from '../models/User.model.js';

let ioInstance = null;

/**
 * Initializes Socket.IO with the HTTP server instance
 * @param {import('http').Server} httpServer
 * @returns {Server}
 */
export const initSocket = (httpServer) => {
  const allowedOrigins = [env.CLIENT_URL, 'http://localhost:3000', 'http://localhost:5173'].filter(Boolean);

  ioInstance = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true
    },
    transports: ['websocket', 'polling']
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.id).select('_id status');
      if (!user || user.status === 'suspended') return next(new Error('Account is unavailable'));
      socket.data.userId = user._id.toString();
      return next();
    } catch {
      return next(new Error('Invalid or expired socket token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);
    console.log(`🔌 Socket connected: ${socket.id}`);

    // Join room (e.g. for specific proposal updates or district announcements)
    socket.on('join_room', (room) => {
      if (typeof room === 'string' && /^(proposal|cycle|project):[a-f\d]{24}$/i.test(room)) socket.join(room);
    });

    socket.on('leave_room', (room) => {
      if (typeof room === 'string' && /^(proposal|cycle|project):[a-f\d]{24}$/i.test(room)) socket.leave(room);
    });

    socket.on('disconnect', (reason) => {
      console.log(`🔌 Socket disconnected: ${socket.id} (${reason})`);
    });
  });

  return ioInstance;
};

/**
 * Get active Socket.IO server instance
 * @returns {Server}
 */
export const getIO = () => {
  if (!ioInstance) {
    throw new Error('Socket.IO has not been initialized yet.');
  }
  return ioInstance;
};
