-- Job applications: per-application status history (the tracking page shows only
-- the steps the admin has actually set, each with its own date and note).
-- Safe to re-run.
ALTER TABLE "jobApplications" ADD COLUMN IF NOT EXISTS "statusHistory" jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Existing rows that already moved on: record their current status once.
UPDATE "jobApplications"
SET "statusHistory" = jsonb_build_array(jsonb_build_object(
  'status', "status",
  'at', to_char(coalesce("statusUpdatedAt", "updatedAt") AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'note', "rejectReason"))
WHERE "statusHistory" = '[]'::jsonb AND "status" <> 'pending';
