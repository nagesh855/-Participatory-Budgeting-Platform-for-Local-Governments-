import { Router } from 'express';
import { checkProposalDuplicates, clearChatHistory, getChatHistory, improveProposal, sendChatMessage, suggestProposalCategory, summarizeComments, summarizeReport, translateText } from '../controllers/ai.controller.js';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { aiLimiter } from '../middlewares/rateLimiter.middleware.js';

const router = Router();
router.post('/chat', aiLimiter, sendChatMessage);
router.get('/chat/history', authenticate, getChatHistory);
router.delete('/chat/history', authenticate, clearChatHistory);
router.post('/proposals/improve', authenticate, aiLimiter, improveProposal);
router.post('/proposals/suggest-category', authenticate, aiLimiter, suggestProposalCategory);
router.post('/proposals/check-duplicates', authenticate, aiLimiter, checkProposalDuplicates);
router.post('/translate', authenticate, aiLimiter, translateText);
router.post('/proposals/:proposalId/summarize-comments', authenticate, authorize('official', 'admin'), aiLimiter, summarizeComments);
router.post('/reports/:cycleId/summary', aiLimiter, summarizeReport);
export default router;
