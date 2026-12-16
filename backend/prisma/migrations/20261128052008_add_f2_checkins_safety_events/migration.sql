-- CreateTable
CREATE TABLE "checkins" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "mood" SMALLINT NOT NULL,
    "energy" SMALLINT NOT NULL,
    "stress" SMALLINT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "local_date" DATE NOT NULL,
    "seq" SMALLINT NOT NULL,

    CONSTRAINT "checkins_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "safety_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "safety_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "checkins_user_local_date_idx" ON "checkins"("user_id", "local_date");

-- CreateIndex
CREATE INDEX "checkins_user_created_at_idx" ON "checkins"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "checkins_user_client_uq" ON "checkins"("user_id", "client_id");

-- CreateIndex
CREATE UNIQUE INDEX "checkins_user_date_seq_uq" ON "checkins"("user_id", "local_date", "seq");

-- CreateIndex
CREATE INDEX "safety_events_user_reason_created_idx" ON "safety_events"("user_id", "reason", "created_at");

-- AddForeignKey
ALTER TABLE "checkins" ADD CONSTRAINT "checkins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "safety_events" ADD CONSTRAINT "safety_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CheckConstraints
ALTER TABLE "checkins"
  ADD CONSTRAINT "checkins_mood_range" CHECK ("mood" BETWEEN 1 AND 5),
  ADD CONSTRAINT "checkins_energy_range" CHECK ("energy" BETWEEN 1 AND 5),
  ADD CONSTRAINT "checkins_stress_range" CHECK ("stress" BETWEEN 1 AND 10),
  ADD CONSTRAINT "checkins_seq_range" CHECK ("seq" BETWEEN 1 AND 5);

ALTER TABLE "safety_events"
  ADD CONSTRAINT "safety_events_reason_enum" CHECK ("reason" IN ('TEXT_MATCH', 'STRESS_STREAK', 'WHO5_LOW'));
