-- Job applications table ("jobApplications") for the public /job-apply form.
-- Idempotent; apply to each DB (prod Neon + local).
-- Table and column names are camelCase (quoted) to match Drizzle's default naming
-- used by src/db/schema.ts (`jobApplications`). "photoKey" / "cvKey" are object
-- keys in the private R2 bucket (media/job-applications/<applicationNo>/...).

CREATE TABLE IF NOT EXISTS "jobApplications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "applicationNo" varchar(20) NOT NULL,
  "post" varchar(150) NOT NULL,
  "pageSlug" varchar(120) DEFAULT 'job' NOT NULL,
  "name" varchar(120) NOT NULL,
  "phone" varchar(15) NOT NULL,
  "email" varchar(160),
  "dateOfBirth" varchar(10),
  "gender" varchar(10),
  "district" varchar(80) NOT NULL,
  "address" text NOT NULL,
  "education" varchar(60) NOT NULL,
  "experienceYears" integer,
  "experienceDetails" text,
  "currentJob" varchar(150),
  "expectedSalary" varchar(60),
  "photoKey" text,
  "cvKey" text,
  "status" varchar(16) DEFAULT 'new' NOT NULL,
  "adminNote" text,
  "createdAt" timestamptz DEFAULT now() NOT NULL,
  "updatedAt" timestamptz DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "jobApplications_applicationNo_idx" ON "jobApplications" ("applicationNo");
CREATE INDEX IF NOT EXISTS "jobApplications_status_created_idx" ON "jobApplications" ("status", "createdAt");
CREATE INDEX IF NOT EXISTS "jobApplications_phone_post_idx" ON "jobApplications" ("phone", "post");
