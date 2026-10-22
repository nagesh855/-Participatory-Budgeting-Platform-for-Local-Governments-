import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import eligibilityRoutes from './eligibility.routes.js';
import adminRoutes from './admin.routes.js';
import proposalRoutes from './proposal.routes.js';
import reviewRoutes from './review.routes.js';
import commentRoutes from './comment.routes.js';
import voteRoutes from './vote.routes.js';
import fundRoutes from './fund.routes.js';
import notificationRoutes from './notification.routes.js';
import analyticsRoutes from './analytics.routes.js';
import projectRoutes from './project.routes.js';
import aiRoutes from './ai.routes.js';
import identityRoutes from './identity.routes.js';

const router = Router();

// Mount modules
router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/notifications', notificationRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/ai', aiRoutes);
router.use('/identity', identityRoutes);
router.use('/projects', projectRoutes);
router.use('/eligibility', eligibilityRoutes);
router.use('/proposals', proposalRoutes);

// Comments module mounts its endpoints:
//   /api/v1/comments/*
//   /api/v1/comments/reports/*
//   /api/v1/proposals/:id/comments
router.use('/comments', commentRoutes);
router.use('/', commentRoutes);

// Voting module mounts its endpoints:
//   /api/v1/votes/*
router.use('/votes', voteRoutes);
router.use('/', voteRoutes);
router.use('/', fundRoutes);

// Review & Shortlist module mounts its own sub-paths:
//   /api/v1/reviews/*    (official/admin)
//   /api/v1/shortlist/*  (public GET, official/admin mutations)
router.use('/', reviewRoutes);

// Admin module mounts its own sub-paths:
//   /api/v1/admin/*       (admin-protected)
//   /api/v1/budget-cycles (public)
//   /api/v1/categories    (public)
router.use('/', adminRoutes);

export default router;
