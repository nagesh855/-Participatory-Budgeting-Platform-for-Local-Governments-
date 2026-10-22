import cron from 'node-cron';
import { FaceTemplate, SystemSetting } from '../models/index.js';
import { env } from '../config/env.js';

export const deleteExpiredIdentityTemplates = async () => {
  const setting = await SystemSetting.findOne({ key: 'identityTemplateRetentionDays' }).select('value').lean();
  const retentionDays = Number(setting?.value) || env.IDENTITY_TEMPLATE_RETENTION_DAYS;
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
  const result = await FaceTemplate.deleteMany({ updatedAt: { $lt: cutoff } });
  return { retentionDays, deleted: result.deletedCount || 0 };
};

export const startIdentityRetentionCron = () => cron.schedule('20 3 * * *', async () => {
  try {
    const result = await deleteExpiredIdentityTemplates();
    if (result.deleted) console.info(`[Cron] Expired identity templates deleted: ${result.deleted}`);
  } catch (error) {
    console.error('[Cron] Identity template retention sweep failed:', error.message);
  }
});
