import cron from 'node-cron';
import {
  ResidencyVerification,
  User,
  Notification,
  AuditLog
} from '../models/index.js';

/**
 * Sweeps the database for expired residency verifications,
 * marks them 'expired', and flips user.isResidencyVerified to false.
 *
 * @returns {Promise<{ processedCount: number, affectedUserIds: string[] }>}
 */
export const checkExpiredResidencies = async () => {
  const now = new Date();
  console.log(`⏰ [Cron] Running residency expiry check at ${now.toISOString()}...`);

  // Find approved verifications whose validity window has passed
  const expiredRecords = await ResidencyVerification.find({
    status: 'approved',
    expiresAt: { $lte: now }
  });

  const affectedUserIds = [];

  for (const record of expiredRecords) {
    record.status = 'expired';
    await record.save();

    // Check if the user has another still-valid approved verification
    const activeAlternative = await ResidencyVerification.findOne({
      user: record.user,
      status: 'approved',
      expiresAt: { $gt: now }
    });

    if (!activeAlternative) {
      await User.findByIdAndUpdate(record.user, {
        $set: { isResidencyVerified: false }
      });
      affectedUserIds.push(record.user.toString());

      // Send notification
      await Notification.create({
        user: record.user,
        type: 'residency_expired',
        title: 'Municipal Residency Verification Expired',
        message:
          'Your proof of residency has reached its expiration date. Please submit a new document to re-verify your voting and proposal eligibility.',
        link: '/eligibility/reverify'
      });
    }

    // Write audit log entry
    await AuditLog.create({
      actor: record.user, // Reference user as subject
      action: 'RESIDENCY_EXPIRED_AUTOMATION',
      entity: 'ResidencyVerification',
      entityId: record._id.toString(),
      before: { status: 'approved', expiresAt: record.expiresAt },
      after: { status: 'expired' }
    });
  }

  console.log(
    `✅ [Cron] Residency expiry sweep complete. Expired records: ${expiredRecords.length}, Users revoked: ${affectedUserIds.length}.`
  );

  return {
    processedCount: expiredRecords.length,
    affectedUserIds
  };
};

/**
 * Initializes the background cron task (runs daily at midnight: '0 0 * * *')
 */
export const startResidencyExpiryCron = () => {
  // Run daily at midnight
  const job = cron.schedule('0 0 * * *', async () => {
    try {
      await checkExpiredResidencies();
    } catch (err) {
      console.error('❌ Error during scheduled residency expiry check:', err);
    }
  });

  console.log('⏰ Scheduled residency expiration cron job initialized (runs daily at 00:00).');
  return job;
};
