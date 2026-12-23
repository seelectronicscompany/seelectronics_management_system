-- Job application tracking pipeline: new statuses, reject reason, status timestamp.
-- Idempotent; apply to each DB (prod Neon + local) AFTER job_applications.sql.
-- Statuses: pending | processing | address_check | nid_check | interview | hired | rejected

ALTER TABLE "jobApplications" ADD COLUMN IF NOT EXISTS "rejectReason" text;
ALTER TABLE "jobApplications" ADD COLUMN IF NOT EXISTS "statusUpdatedAt" timestamptz;

ALTER TABLE "jobApplications" ALTER COLUMN "status" TYPE varchar(20);
ALTER TABLE "jobApplications" ALTER COLUMN "status" SET DEFAULT 'pending';

-- Legacy values from before the pipeline.
UPDATE "jobApplications" SET "status" = 'pending' WHERE "status" = 'new';
UPDATE "jobApplications" SET "status" = 'processing' WHERE "status" = 'shortlisted';
