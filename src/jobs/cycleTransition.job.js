import cron from 'node-cron';
import { BudgetCycle } from '../models/index.js';
import { AuditLog } from '../models/index.js';

/**
 * Automatic Budget Cycle Status Transition Job
 *
 * Runs every hour at :00 and advances budget cycle statuses based on
 * the current date compared to the defined time windows.
 *
 * Transition table (date-driven):
 *   draft            → proposal_open  (when proposalWindow.start has passed)
 *   proposal_open    → review         (when proposalWindow.end has passed)
 *   review           → voting         (when votingWindow.start has passed)
 *   voting           → tallying       (when votingWindow.end has passed)
 *
 * NOTE: funded, implementation, closed are manual admin transitions.
 */
const DATE_DRIVEN_TRANSITIONS = [
  {
    from: 'draft',
    to: 'proposal_open',
    condition: (cycle, now) =>
      cycle.proposalWindow?.start && now >= new Date(cycle.proposalWindow.start)
  },
  {
    from: 'proposal_open',
    to: 'review',
    condition: (cycle, now) =>
      cycle.proposalWindow?.end && now >= new Date(cycle.proposalWindow.end)
  },
  {
    from: 'review',
    to: 'voting',
    condition: (cycle, now) =>
      cycle.votingWindow?.start && now >= new Date(cycle.votingWindow.start)
  },
  {
    from: 'voting',
    to: 'tallying',
    condition: (cycle, now) =>
      cycle.votingWindow?.end && now >= new Date(cycle.votingWindow.end)
  }
];

async function runCycleTransitionJob() {
  const now = new Date();
  const fromStatuses = DATE_DRIVEN_TRANSITIONS.map(t => t.from);

  let cycles;
  try {
    cycles = await BudgetCycle.find({ status: { $in: fromStatuses } });
  } catch (err) {
    console.error('[CycleJob] Failed to query budget cycles:', err.message);
    return;
  }

  if (!cycles.length) return;

  for (const cycle of cycles) {
    const transition = DATE_DRIVEN_TRANSITIONS.find(
      t => t.from === cycle.status && t.condition(cycle, now)
    );

    if (!transition) continue;

    const previousStatus = cycle.status;
    cycle.status = transition.to;

    try {
      await cycle.save();

      // Record an automated audit log entry
      await AuditLog.create({
        actor: cycle.createdBy, // attribute to the cycle owner
        action: 'BUDGET_CYCLE_AUTO_TRANSITION',
        entity: 'BudgetCycle',
        entityId: cycle._id,
        before: { status: previousStatus },
        after: { status: cycle.status },
        ip: 'SYSTEM',
        userAgent: 'CronJob/cycle-transition'
      });

      console.info(
        `[CycleJob] Cycle "${cycle.title}" (${cycle._id}): ${previousStatus} → ${cycle.status}`
      );
    } catch (err) {
      console.error(
        `[CycleJob] Failed to transition cycle "${cycle.title}" (${cycle._id}):`,
        err.message
      );
    }
  }
}

/**
 * Registers the budget cycle transition cron job.
 * Schedule: every hour on the hour (0 * * * *)
 */
export function registerCycleTransitionJob() {
  cron.schedule('0 * * * *', async () => {
    console.info('[CycleJob] Running automatic cycle status transition check...');
    await runCycleTransitionJob();
  });

  console.info('[CycleJob] Budget cycle auto-transition job scheduled (every hour).');
}
