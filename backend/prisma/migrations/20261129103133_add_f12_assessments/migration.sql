-- CreateTable
CREATE TABLE "assessments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "instrument" TEXT NOT NULL,
    "instrument_version" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "answers" SMALLINT[],
    "raw_score" SMALLINT NOT NULL,
    "score_pct" SMALLINT NOT NULL,
    "taken_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "local_date" DATE NOT NULL,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "assessments_user_kind_taken_at_idx" ON "assessments"("user_id", "kind", "taken_at");

-- PartialUniqueIndex: hanya satu baseline per pengguna
CREATE UNIQUE INDEX "assessments_one_baseline_per_user_uq" ON "assessments"("user_id") WHERE "kind" = 'baseline';

-- CheckConstraints
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_kind_chk" CHECK ("kind" IN ('baseline', 'followup'));
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_answers_len_chk" CHECK (cardinality("answers") = 5);
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_raw_score_chk" CHECK ("raw_score" BETWEEN 0 AND 25);
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_score_pct_chk" CHECK ("score_pct" BETWEEN 0 AND 100);

-- AddForeignKey
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
