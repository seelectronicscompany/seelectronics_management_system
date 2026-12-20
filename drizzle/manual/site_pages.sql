-- Page Builder table ("sitePages"). Idempotent; apply to each DB (prod Neon + local).
-- Table and column names are camelCase (quoted) to match Drizzle's default naming
-- used by src/db/schema.ts (`sitePages`). Content columns are typed JSON, see
-- src/lib/site-pages/types.ts.

CREATE TABLE IF NOT EXISTS "sitePages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" varchar(120) NOT NULL,
  "title" varchar(200) NOT NULL,
  "description" text,
  "status" varchar(12) DEFAULT 'draft' NOT NULL,
  "theme" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "topbar" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "hero" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "blocks" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "footer" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "contact" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "sortOrder" integer DEFAULT 0 NOT NULL,
  "createdAt" timestamptz DEFAULT now() NOT NULL,
  "updatedAt" timestamptz DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "sitePages_slug_idx" ON "sitePages" ("slug");
CREATE INDEX IF NOT EXISTS "sitePages_status_sort_idx" ON "sitePages" ("status", "sortOrder");
