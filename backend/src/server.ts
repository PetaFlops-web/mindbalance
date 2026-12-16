import { env } from './config/env.js';
import { disconnectPrisma } from './db/prisma.js';
import { createSmtpMailer } from './lib/mailer.js';
import { logger } from './middleware/logger.js';
import { deleteExpiredSessions } from './modules/auth/auth.repository.js';
import { startReminderScheduler } from './modules/notifications/reminderScheduler.js';
import { createApp } from './app.js';

const SESSION_PRUNE_INTERVAL_MS = 60 * 60 * 1000;
const SHUTDOWN_FORCE_TIMEOUT_MS = 10_000;

const app = createApp();
const smtpMailer = createSmtpMailer();
const reminderScheduler =
  env.EMAIL_REMINDER_ENABLED && env.REMINDER_SCHEDULER_INTERVAL_MS > 0
    ? startReminderScheduler({
        mailer: smtpMailer,
        intervalMs: env.REMINDER_SCHEDULER_INTERVAL_MS,
      })
    : null;

const pruneSessions = async (): Promise<void> => {
  try {
    const deleted = await deleteExpiredSessions();
    if (deleted > 0) {
      logger.info({ deleted }, 'Sesi kedaluwarsa dibersihkan');
    }
  } catch (err) {
    logger.warn({ err }, 'Gagal membersihkan sesi kedaluwarsa');
  }
};

void pruneSessions();
const sessionPruneTimer = setInterval(() => {
  void pruneSessions();
}, SESSION_PRUNE_INTERVAL_MS);
sessionPruneTimer.unref();

const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      env: env.NODE_ENV,
      emailReminderScheduler: Boolean(reminderScheduler),
    },
    'MindBalance backend running',
  );
});

let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  logger.info({ signal }, 'Shutting down backend');

  const forceTimer = setTimeout(() => {
    logger.error({ signal }, 'Forced backend shutdown after timeout');
    process.exit(1);
  }, SHUTDOWN_FORCE_TIMEOUT_MS);
  forceTimer.unref();

  clearInterval(sessionPruneTimer);
  try {
    await reminderScheduler?.stop();
  } catch (err) {
    logger.warn({ err }, 'Gagal menghentikan reminder scheduler secara mulus');
  }
  smtpMailer.close?.();

  server.close(async () => {
    try {
      await disconnectPrisma();
    } catch (err) {
      logger.error({ err }, 'Gagal memutus koneksi Prisma saat shutdown');
    } finally {
      clearTimeout(forceTimer);
      process.exit(0);
    }
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception, shutting down');
  void shutdown('uncaughtException');
});
