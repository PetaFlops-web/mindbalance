-- CreateTable
CREATE TABLE "checkin_triggers" (
    "checkin_id" UUID NOT NULL,
    "category" TEXT NOT NULL,

    CONSTRAINT "checkin_triggers_pkey" PRIMARY KEY ("checkin_id","category")
);

-- AddForeignKey
ALTER TABLE "checkin_triggers" ADD CONSTRAINT "checkin_triggers_checkin_id_fkey" FOREIGN KEY ("checkin_id") REFERENCES "checkins"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CheckConstraint
ALTER TABLE "checkin_triggers"
  ADD CONSTRAINT "checkin_triggers_category_enum" CHECK (
    "category" IN (
      'tugas_tenggat',
      'ujian_nilai',
      'organisasi_kegiatan',
      'keuangan',
      'relasi',
      'tidur_kesehatan',
      'distraksi_digital',
      'masa_depan_karier'
    )
  );

-- EnforceMax3TriggersPerCheckin
CREATE OR REPLACE FUNCTION fn_enforce_max_3_checkin_triggers()
RETURNS TRIGGER AS $$
DECLARE
  existing_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO existing_count
  FROM "checkin_triggers"
  WHERE "checkin_id" = NEW."checkin_id";

  IF existing_count >= 3 THEN
    RAISE EXCEPTION 'CHECKIN_TRIGGERS_LIMIT_EXCEEDED';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_checkin_triggers_max_3"
BEFORE INSERT ON "checkin_triggers"
FOR EACH ROW
EXECUTE FUNCTION fn_enforce_max_3_checkin_triggers();
