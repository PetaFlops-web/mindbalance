-- AlterTable
ALTER TABLE "safety_events" ADD COLUMN "local_date" DATE;
UPDATE "safety_events" SET "local_date" = ("created_at" AT TIME ZONE 'Asia/Jakarta')::date WHERE "local_date" IS NULL;
ALTER TABLE "safety_events" ALTER COLUMN "local_date" SET NOT NULL;

-- AlterTable
ALTER TABLE "users" ADD COLUMN "adult_confirmed_at" TIMESTAMPTZ;

-- CreateIndex
CREATE INDEX "safety_events_user_local_date_idx" ON "safety_events"("user_id", "local_date");
