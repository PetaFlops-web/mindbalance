import type { Mailer } from '../../lib/mailer.js';
import { logger } from '../../middleware/logger.js';
import { processDailyCheckinReminders } from './notifications.service.js';

export interface StartReminderSchedulerOptions {
  mailer: Mailer;
  intervalMs: number;
}

export interface ReminderSchedulerHandle {
  stop(): Promise<void>;
  triggerNow(): Promise<void>;
}

/**
 * Menjalankan scheduler pengingat check-in berkala dengan guard anti-overlap dan pembersihan saat shutdown.
 */
export function startReminderScheduler(
  options: StartReminderSchedulerOptions,
): ReminderSchedulerHandle {
  let inFlightTick: Promise<void> | null = null;
  let stopped = false;

  const runTick = async (): Promise<void> => {
    if (inFlightTick || stopped) {
      return inFlightTick ?? undefined;
    }

    inFlightTick = (async () => {
      try {
        const summary = await processDailyCheckinReminders({ mailer: options.mailer });
        if (!summary.skipped && (summary.sent > 0 || summary.failed > 0)) {
          logger.info(
            { checked: summary.checked, sent: summary.sent, failed: summary.failed },
            'Siklus pengingat check-in email selesai',
          );
        }
      } catch (err) {
        logger.error({ err }, 'Kesalahan tak terduga pada scheduler pengingat email');
      } finally {
        inFlightTick = null;
      }
    })();

    return inFlightTick;
  };

  const timer = setInterval(() => {
    void runTick();
  }, options.intervalMs);
  timer.unref();

  return {
    async stop(): Promise<void> {
      stopped = true;
      clearInterval(timer);
      if (inFlightTick) {
        await inFlightTick;
      }
    },
    async triggerNow(): Promise<void> {
      await runTick();
    },
  };
}
