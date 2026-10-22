import { Router } from 'express';
import Joi from 'joi';
import { authenticate, authorize } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { analyticsOverview, exportAnalytics, getAnalytics } from '../controllers/analytics.controller.js';

const router=Router();
const id=Joi.string().pattern(/^[a-f\d]{24}$/i).required();
const query=Joi.object({startDate:Joi.date().iso(),endDate:Joi.date().iso().min(Joi.ref('startDate')),type:Joi.string().valid('participation','votes-by-category','votes-by-area','demographics','funnel','budget','spending','trends')});
router.use(authenticate,authorize('official','admin'));
router.get('/overview',analyticsOverview);
router.get('/:cycleId/export',validate({params:Joi.object({cycleId:id}),query}),exportAnalytics);
router.get('/:cycleId/:metric(participation|votes-by-category|votes-by-area|demographics|funnel|trends|budget|spending)',validate({params:Joi.object({cycleId:id}),query}),getAnalytics);
export default router;
