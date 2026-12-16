-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN     "email_reminder_enabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "email_reminder_hour" SMALLINT NOT NULL DEFAULT 19;

-- CreateTable
CREATE TABLE "email_notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "local_date" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "attempt_count" SMALLINT NOT NULL DEFAULT 0,
    "message_id" TEXT,
    "error_code" TEXT,
    "sent_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "email_notifications_user_local_date_idx" ON "email_notifications"("user_id", "local_date");

-- CreateIndex
CREATE UNIQUE INDEX "email_notifications_user_kind_date_uq" ON "email_notifications"("user_id", "kind", "local_date");

-- AddForeignKey
ALTER TABLE "email_notifications" ADD CONSTRAINT "email_notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- CheckConstraints
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_email_reminder_hour_chk" CHECK ("email_reminder_hour" BETWEEN 0 AND 23);
ALTER TABLE "email_notifications" ADD CONSTRAINT "email_notifications_status_chk" CHECK ("status" IN ('pending', 'sent', 'failed'));
ALTER TABLE "email_notifications" ADD CONSTRAINT "email_notifications_attempt_count_chk" CHECK ("attempt_count" >= 0);
