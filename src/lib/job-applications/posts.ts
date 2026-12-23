import "server-only";

import { db } from "@/db/drizzle";
import { sitePages } from "@/db/schema";
import { normalizePage } from "@/lib/site-pages/types";
import { and, eq } from "drizzle-orm";

export type JobPageInfo = {
  /** True when a PUBLISHED site page with this slug exists. */
  found: boolean;
  /** Post names: first column of the page's first table block. */
  posts: string[];
  /** The page's contact phone ("" when none). */
  phone: string;
};

const EMPTY: JobPageInfo = { found: false, posts: [], phone: "" };

/**
 * Post options for the public application form, read from the job circular
 * page. Never throws: a missing / draft page, a page without a table or a DB
 * error all give an empty list (the form then shows only the free-text input).
 * `slug` must already be sanitised (safeJobPageSlug).
 */
export async function getJobPageInfo(slug: string): Promise<JobPageInfo> {
  try {
    const [row] = await db
      .select()
      .from(sitePages)
      .where(and(eq(sitePages.slug, slug), eq(sitePages.status, "published")))
      .limit(1);
    if (!row) return EMPTY;

    const page = normalizePage(row);
    const table = page.blocks.find((b) => b.type === "table");
    const seen = new Set<string>();
    const posts: string[] = [];
    if (table && table.type === "table") {
      for (const r of table.rows) {
        // Table cells may carry the builder's light markdown (**bold**).
        const name = String(r[0] ?? "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim().slice(0, 150);
        if (name.length < 2 || seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        posts.push(name);
      }
    }
    return { found: true, posts, phone: String(page.contact.phone || "").trim() };
  } catch (error) {
    console.error("getJobPageInfo error:", error);
    return EMPTY;
  }
}
