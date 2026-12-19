-- SE App Store table ("storeApps"). Idempotent; apply to each DB (prod Neon + local).
-- Table and column names are camelCase (quoted) to match Drizzle's default naming
-- used by src/db/schema.ts (`storeApps`).

CREATE TABLE IF NOT EXISTS "storeApps" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" varchar(120) NOT NULL,
  "name" varchar(150) NOT NULL,
  "tagline" varchar(250),
  "description" text,
  "category" varchar(60),
  "iconKey" text,
  "screenshotKeys" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "version" varchar(40),
  "sizeLabel" varchar(30),
  "packageName" varchar(150),
  "apkKey" text,
  "apkUrl" text,
  "whatsNew" text,
  "minAndroid" varchar(30),
  "downloads" integer DEFAULT 0 NOT NULL,
  "isPublished" boolean DEFAULT true NOT NULL,
  "sortOrder" integer DEFAULT 0 NOT NULL,
  "createdAt" timestamptz DEFAULT now() NOT NULL,
  "updatedAt" timestamptz DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "storeApps_slug_idx" ON "storeApps" ("slug");
CREATE INDEX IF NOT EXISTS "storeApps_published_sort_idx" ON "storeApps" ("isPublished", "sortOrder");
