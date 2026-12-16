-- CreateTable
CREATE TABLE "insight_batches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "local_date" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "insight_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "insights" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "batch_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "facts" JSONB NOT NULL,
    "position" SMALLINT NOT NULL,

    CONSTRAINT "insights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_usage" (
    "user_id" UUID NOT NULL,
    "local_date" DATE NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ai_usage_pkey" PRIMARY KEY ("user_id","local_date")
);

-- CreateIndex
CREATE UNIQUE INDEX "insight_batches_user_local_date_uq" ON "insight_batches"("user_id", "local_date");

-- CreateIndex
CREATE INDEX "insights_user_batch_pos_idx" ON "insights"("user_id", "batch_id", "position");

-- CreateIndex
CREATE INDEX "ai_usage_local_date_idx" ON "ai_usage"("local_date");

-- AddForeignKey
ALTER TABLE "insight_batches" ADD CONSTRAINT "insight_batches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insights" ADD CONSTRAINT "insights_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "insight_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "insights" ADD CONSTRAINT "insights_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CheckConstraints
ALTER TABLE "insight_batches" ADD CONSTRAINT "insight_batches_status_chk" CHECK ("status" IN ('ready', 'no_pattern'));
ALTER TABLE "insights" ADD CONSTRAINT "insights_type_chk" CHECK ("type" IN ('weekday_energy', 'stress_trend', 'top_trigger', 'focus_stress', 'coping_helpful'));
ALTER TABLE "insights" ADD CONSTRAINT "insights_position_chk" CHECK ("position" BETWEEN 1 AND 3);
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_count_chk" CHECK ("count" >= 0);
