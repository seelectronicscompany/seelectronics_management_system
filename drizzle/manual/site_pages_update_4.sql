-- Page Builder update 4 (no schema change) — HAND-WRITTEN, not generated.
-- For a DB where the job circular page (slug "job") ALREADY exists
-- (site_pages_update_3.sql only inserts it when missing, so an existing page does
-- not get the new button from the template).
--
-- Adds the online application form link to the existing page WITHOUT touching
-- the owner's other edits. Safe to re-run (each statement skips when already done).
-- The same change can be made by hand in the Page Builder instead.
--
--   https://admin.seelectronicsbd.com/job-apply   (src/app/job-apply)

-- (a) "apply-cta" note block: put "অনলাইনে আবেদন করুন" first in its buttons.
UPDATE "sitePages" p
SET "blocks" = (
      SELECT jsonb_agg(
               CASE
                 WHEN b->>'id' = 'apply-cta' AND b->>'type' = 'note'
                 THEN jsonb_set(
                        b,
                        '{actions}',
                        '[{"label":"অনলাইনে আবেদন করুন","href":"https://admin.seelectronicsbd.com/job-apply","style":"link"}]'::jsonb
                          || CASE WHEN jsonb_typeof(b->'actions') = 'array' THEN b->'actions' ELSE '[]'::jsonb END
                      )
                 ELSE b
               END
               ORDER BY ord
             )
      FROM jsonb_array_elements(p."blocks") WITH ORDINALITY AS t(b, ord)
    ),
    "updatedAt" = now()
WHERE p."slug" = 'job'
  AND jsonb_typeof(p."blocks") = 'array'
  -- the block exists and has room (max 6 buttons per block) …
  AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(p."blocks") AS b
        WHERE b->>'id' = 'apply-cta' AND b->>'type' = 'note'
          AND (jsonb_typeof(b->'actions') <> 'array' OR jsonb_array_length(b->'actions') < 6)
      )
  -- … and the page does not link to the form yet.
  AND p."blocks"::text NOT LIKE '%/job-apply%';

-- (b) Top bar: the highlighted "আবেদন করুন" link opens the form instead of WhatsApp.
UPDATE "sitePages" p
SET "topbar" = jsonb_set(
      p."topbar",
      '{links}',
      (
        SELECT jsonb_agg(
                 CASE
                   WHEN l->>'label' = 'আবেদন করুন' AND l->>'href' LIKE 'https://wa.me/%'
                   THEN jsonb_set(l, '{href}', '"https://admin.seelectronicsbd.com/job-apply"'::jsonb)
                   ELSE l
                 END
                 ORDER BY ord
               )
        FROM jsonb_array_elements(p."topbar"->'links') WITH ORDINALITY AS t(l, ord)
      )
    ),
    "updatedAt" = now()
WHERE p."slug" = 'job'
  AND jsonb_typeof(p."topbar"->'links') = 'array'
  AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(p."topbar"->'links') AS l
        WHERE l->>'label' = 'আবেদন করুন' AND l->>'href' LIKE 'https://wa.me/%'
      );
