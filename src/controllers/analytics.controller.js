import { analyticsService } from '../services/analytics.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const actions={participation:(id,q)=>analyticsService.participation(id,q),'votes-by-category':(id,q)=>analyticsService.byCategory(id,q),'votes-by-area':(id,q)=>analyticsService.byArea(id,q),demographics:(id,q)=>analyticsService.demographics(id,q),funnel:(id)=>analyticsService.funnel(id),trends:(id)=>analyticsService.trends(id),budget:(id)=>analyticsService.budget(id),spending:(id)=>analyticsService.spending(id)};
export const analyticsOverview=asyncHandler(async(_req,res)=>new ApiResponse(200,await analyticsService.overview(),'Analytics overview retrieved.').send(res));
export const getAnalytics=asyncHandler(async(req,res)=>new ApiResponse(200,await actions[req.params.metric](req.params.cycleId,req.query),'Analytics retrieved.').send(res));
export const exportAnalytics=asyncHandler(async(req,res)=>{
 const result=await analyticsService.export(req.params.cycleId,req.query.type,req.query);
 const records=Array.isArray(result)?result:(result.series||result.areas||result.proposals||result.perProposal||result.perCategory||[result]);
 const columns=[...new Set(records.flatMap(row=>Object.keys(row||{})))];
 const quote=value=>`"${String(typeof value==='object'?JSON.stringify(value):value??'').replaceAll('"','""')}"`;
 const content=[columns.map(quote).join(','),...records.map(row=>columns.map(key=>quote(row?.[key])).join(','))].join('\n');
 res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Content-Disposition',`attachment; filename="analytics-${req.params.cycleId}-${req.query.type}.csv"`);return res.status(200).send(content);
});
