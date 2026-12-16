-- Dedup aman bila ada lebih dari 1 check-in per tanggal lokal sebelum index unik 1x/hari dibuat
DELETE FROM "checkins" a
USING "checkins" b
WHERE a."user_id" = b."user_id"
  AND a."local_date" = b."local_date"
  AND a."seq" < b."seq";

-- AlterTable
ALTER TABLE "checkins" ADD COLUMN     "other_context_enc" TEXT,
ADD COLUMN     "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "insight_batches" ADD COLUMN     "checkin_updated_at" TIMESTAMPTZ,
ADD COLUMN     "solutions" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE "coping_ratings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "suggestion_key" TEXT NOT NULL,
    "checkin_id" UUID,
    "mood_before" SMALLINT NOT NULL,
    "mood_after" SMALLINT NOT NULL,
    "note_enc" TEXT,
    "local_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coping_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "coping_ratings_user_local_date_idx" ON "coping_ratings"("user_id", "local_date");

-- CreateIndex
CREATE INDEX "coping_ratings_user_created_at_idx" ON "coping_ratings"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "checkins_user_local_date_uq" ON "checkins"("user_id", "local_date");

-- AddForeignKey
ALTER TABLE "coping_ratings" ADD CONSTRAINT "coping_ratings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coping_ratings" ADD CONSTRAINT "coping_ratings_checkin_id_fkey" FOREIGN KEY ("checkin_id") REFERENCES "checkins"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CheckConstraints
ALTER TABLE "coping_ratings" ADD CONSTRAINT "coping_ratings_mood_before_chk" CHECK ("mood_before" BETWEEN 1 AND 5);
ALTER TABLE "coping_ratings" ADD CONSTRAINT "coping_ratings_mood_after_chk" CHECK ("mood_after" BETWEEN 1 AND 5);

ALTER TABLE "checkin_triggers" DROP CONSTRAINT IF EXISTS "checkin_triggers_category_enum";
ALTER TABLE "checkin_triggers" ADD CONSTRAINT "checkin_triggers_category_enum" CHECK (
  "category" IN (
    'tugas_tenggat',
    'ujian_nilai',
    'organisasi_kegiatan',
    'keuangan',
    'relasi',
    'tidur_kesehatan',
    'distraksi_digital',
    'masa_depan_karier',
    'lainnya'
  )
);

ALTER TABLE "insights" DROP CONSTRAINT IF EXISTS "insights_type_chk";
ALTER TABLE "insights" ADD CONSTRAINT "insights_type_chk" CHECK (
  "type" IN (
    'weekly_stress_diff',
    'weekday_energy',
    'stress_trend',
    'top_trigger',
    'focus_stress',
    'coping_helpful'
  )
);
