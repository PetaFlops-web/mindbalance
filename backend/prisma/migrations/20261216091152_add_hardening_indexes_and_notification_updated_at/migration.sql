-- AlterTable
ALTER TABLE "email_notifications" ADD COLUMN     "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "insights_batch_pos_idx" ON "insights"("batch_id", "position");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE INDEX "user_settings_reminder_consent_idx" ON "user_settings"("email_reminder_enabled", "consent_version");
