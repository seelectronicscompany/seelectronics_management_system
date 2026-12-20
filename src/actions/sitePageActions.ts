"use server";

import { db } from "@/db/drizzle";
import { sitePages } from "@/db/schema";
import { verifySession } from "@/lib";
import { deleteObject, putObject } from "@/lib/s3";
import {
  collectPageKeys,
  isOwnImageKey,
  normalizePage,
  sitePageInputSchema,
  type NormalizedPage,
  type SitePageInput,
} from "@/lib/site-pages/types";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

// ---------------------------------------------------------------------------
// Page Builder ("পেজ বিল্ডার") — admin CRUD + image upload.
// Every action re-checks the admin session server-side. Images are uploaded
// server-side (FormData -> sharp -> R2 PutObject; the bucket has no CORS for
// browser PUTs) and served by /api/page-media/<key>.
// ---------------------------------------------------------------------------

const requireAdmin = async () => {
  const s = await verifySession(false, "admin");
  return s ? { userId: s.userId as string } : null;
};

const UNAUTHORIZED = { success: false as const, message: "Unauthorized" };
const SLUG_TAKEN = "এই লিংক (slug) ইতিমধ্যে অন্য একটি পেজে ব্যবহার হয়েছে। অন্য একটি দিন।";
const NOT_FOUND = "পেজটি পাওয়া যায়নি";

const isUniqueViolation = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string }; message?: string };
  return (
    err?.code === "23505" ||
    err?.cause?.code === "23505" ||
    /duplicate key|unique constraint/i.test(String(err?.message || ""))
  );
};

function revalidatePages(...slugs: (string | null | undefined)[]) {
  revalidatePath("/pages-manage");
  for (const s of slugs) if (s) revalidatePath(`/p/${s}`);
}

type SitePageRow = typeof sitePages.$inferSelect;

export type SitePageSummary = {
  id: string;
  slug: string;
  title: string;
  status: "published" | "draft";
  sortOrder: number;
  blockCount: number;
  heroImage: string;
  updatedAt: Date;
};

export type SitePageFull = NormalizedPage & { id: string; updatedAt: Date };

const toSummary = (r: SitePageRow): SitePageSummary => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  status: r.status === "published" ? "published" : "draft",
  sortOrder: r.sortOrder,
  blockCount: Array.isArray(r.blocks) ? r.blocks.length : 0,
  heroImage: typeof r.hero?.image === "string" ? r.hero.image : "",
  updatedAt: r.updatedAt,
});

const toFull = (r: SitePageRow): SitePageFull => ({ ...normalizePage(r), id: r.id, updatedAt: r.updatedAt });

/** Object keys referenced by pages other than `exceptId`. */
async function keysInUse(exceptId?: string | null) {
  const rows = await db
    .select({ id: sitePages.id, topbar: sitePages.topbar, hero: sitePages.hero, blocks: sitePages.blocks })
    .from(sitePages);
  const used = new Set<string>();
  for (const r of rows) {
    if (exceptId && r.id === exceptId) continue;
    for (const k of collectPageKeys(r)) used.add(k);
  }
  return used;
}

async function deleteKeys(keys: string[]) {
  await Promise.all(keys.filter(isOwnImageKey).map((k) => deleteObject({ Key: k }).catch(() => {})));
}

// ------------------------------- Reads -------------------------------------

export async function getSitePagesAdmin() {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const rows = await db
      .select()
      .from(sitePages)
      .orderBy(asc(sitePages.sortOrder), desc(sitePages.createdAt))
      .limit(500);
    return { success: true as const, data: rows.map(toSummary) };
  } catch (error) {
    console.error("getSitePagesAdmin error:", error);
    return { success: false as const, message: "পেজের তালিকা লোড করা যায়নি" };
  }
}

export async function getSitePageAdmin(id: string) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const [row] = await db.select().from(sitePages).where(eq(sitePages.id, String(id))).limit(1);
    if (!row) return { success: false as const, message: NOT_FOUND };
    return { success: true as const, data: toFull(row) };
  } catch (error) {
    console.error("getSitePageAdmin error:", error);
    return { success: false as const, message: "পেজ লোড করা যায়নি" };
  }
}

// ------------------------------- Writes ------------------------------------

/** Create (no id) or update (id) a page. Validated with the shared zod schema. */
export async function saveSitePage(input: SitePageInput) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const parsed = sitePageInputSchema.safeParse(input);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const where = issue?.path?.length ? ` (${issue.path.join(" › ")})` : "";
      return { success: false as const, message: `${issue?.message || "তথ্য সঠিক নয়"}${where}` };
    }
    const p = parsed.data;
    const id = p.id || null;

    // Images: only our own uploads or external http(s) / same-site links.
    const badImage = [p.topbar.logoImage, p.hero.image, ...p.blocks.flatMap((b) => imagesOf(b))].find(
      (v) => v && !isOwnImageKey(v) && !/^(https?:\/\/|\/(?!\/))[^\s<>"'()]*$/i.test(v),
    );
    if (badImage) return { success: false as const, message: "ছবির লিংক সঠিক নয় (https:// দিয়ে শুরু হতে হবে)" };

    // Block ids must be unique (the editor relies on them).
    const seen = new Set<string>();
    for (const b of p.blocks) {
      if (seen.has(b.id)) b.id = `${b.id}-${randomUUID().slice(0, 6)}`;
      seen.add(b.id);
    }

    const [clash] = await db
      .select({ id: sitePages.id })
      .from(sitePages)
      .where(id ? and(eq(sitePages.slug, p.slug), ne(sitePages.id, id)) : eq(sitePages.slug, p.slug))
      .limit(1);
    if (clash) return { success: false as const, message: SLUG_TAKEN };

    const values = {
      slug: p.slug,
      title: p.title,
      description: p.description || null,
      status: p.status,
      sortOrder: p.sortOrder,
      theme: p.theme,
      topbar: p.topbar,
      hero: p.hero,
      blocks: p.blocks,
      footer: p.footer,
      contact: p.contact,
    };

    let saved: SitePageRow;
    let oldSlug: string | null = null;
    let staleKeys: string[] = [];

    if (id) {
      const [existing] = await db.select().from(sitePages).where(eq(sitePages.id, id)).limit(1);
      if (!existing) return { success: false as const, message: NOT_FOUND };
      oldSlug = existing.slug;
      const [row] = await db
        .update(sitePages)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(sitePages.id, id))
        .returning();
      if (!row) return { success: false as const, message: NOT_FOUND };
      saved = row;

      const keep = new Set(collectPageKeys(values));
      const dropped = collectPageKeys(existing).filter((k) => !keep.has(k));
      if (dropped.length) {
        const used = await keysInUse(id);
        staleKeys = dropped.filter((k) => !used.has(k));
      }
    } else {
      const [row] = await db.insert(sitePages).values(values).returning();
      saved = row;
    }

    await deleteKeys(staleKeys);
    revalidatePages(saved.slug, oldSlug !== saved.slug ? oldSlug : null);
    return {
      success: true as const,
      data: toFull(saved),
      message: id ? "পেজ আপডেট হয়েছে" : "নতুন পেজ তৈরি হয়েছে",
    };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false as const, message: SLUG_TAKEN };
    console.error("saveSitePage error:", error);
    return { success: false as const, message: "সংরক্ষণ করা যায়নি" };
  }
}

function imagesOf(block: unknown): string[] {
  const b = (block ?? {}) as { image?: unknown; items?: unknown };
  const out: string[] = [];
  if (typeof b.image === "string") out.push(b.image);
  if (Array.isArray(b.items))
    for (const it of b.items as { image?: unknown }[]) if (typeof it?.image === "string") out.push(it.image);
  return out;
}

/** Quick publish / unpublish from the list. */
export async function setSitePageStatus(id: string, status: "published" | "draft") {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const next = status === "published" ? "published" : "draft";
    const [row] = await db
      .update(sitePages)
      .set({ status: next, updatedAt: new Date() })
      .where(eq(sitePages.id, String(id)))
      .returning({ slug: sitePages.slug, status: sitePages.status });
    if (!row) return { success: false as const, message: NOT_FOUND };
    revalidatePages(row.slug);
    return {
      success: true as const,
      status: next as "published" | "draft",
      message: next === "published" ? "পেজ প্রকাশ করা হয়েছে (লাইভ)" : "পেজ খসড়া করা হয়েছে (লাইভ নেই)",
    };
  } catch (error) {
    console.error("setSitePageStatus error:", error);
    return { success: false as const, message: "পরিবর্তন করা যায়নি" };
  }
}

/** Copy a page as a new DRAFT ("<slug>-copy", "<slug>-copy-2", …). Images are shared. */
export async function duplicateSitePage(id: string) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const [src] = await db.select().from(sitePages).where(eq(sitePages.id, String(id))).limit(1);
    if (!src) return { success: false as const, message: NOT_FOUND };

    const taken = new Set(
      (await db.select({ slug: sitePages.slug }).from(sitePages)).map((r) => r.slug),
    );
    const base = `${src.slug}`.slice(0, 100);
    let slug = `${base}-copy`;
    for (let n = 2; taken.has(slug) && n < 500; n++) slug = `${base}-copy-${n}`;

    const [row] = await db
      .insert(sitePages)
      .values({
        slug,
        title: `${src.title} (কপি)`.slice(0, 200),
        description: src.description,
        status: "draft",
        sortOrder: src.sortOrder + 1,
        theme: src.theme,
        topbar: src.topbar,
        hero: src.hero,
        blocks: src.blocks,
        footer: src.footer,
        contact: src.contact,
      })
      .returning();
    revalidatePages();
    return { success: true as const, data: toSummary(row), message: "পেজের কপি তৈরি হয়েছে (খসড়া)" };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false as const, message: SLUG_TAKEN };
    console.error("duplicateSitePage error:", error);
    return { success: false as const, message: "কপি করা যায়নি" };
  }
}

/** Delete a page, plus its uploaded images that no other page uses. */
export async function deleteSitePage(id: string) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const [row] = await db.delete(sitePages).where(eq(sitePages.id, String(id))).returning();
    if (!row) return { success: false as const, message: NOT_FOUND };
    const keys = collectPageKeys(row);
    if (keys.length) {
      const used = await keysInUse();
      await deleteKeys(keys.filter((k) => !used.has(k)));
    }
    revalidatePages(row.slug);
    return { success: true as const, message: "পেজ মুছে ফেলা হয়েছে" };
  } catch (error) {
    console.error("deleteSitePage error:", error);
    return { success: false as const, message: "মুছে ফেলা যায়নি" };
  }
}

// ------------------------------- Uploads -----------------------------------

/**
 * Upload one image (server-side: the browser never talks to R2). kind:
 *  - "photo": banners / content images, max 1800px wide
 *  - "icon":  logos / tile icons, max 256px
 * Returns the object key (stored in the page JSON) and a preview URL.
 */
export async function uploadSitePageImage(formData: FormData) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const kind = String(formData.get("kind") || "photo") === "icon" ? "icon" : "photo";
    const file = formData.get("file") as File | null;
    if (!file || typeof file === "string" || file.size === 0) {
      return { success: false as const, message: "ছবি নির্বাচন করুন" };
    }
    if (!file.type.startsWith("image/")) return { success: false as const, message: "শুধু ছবি আপলোড করা যাবে" };
    if (file.size > 9 * 1024 * 1024) return { success: false as const, message: "ছবিটি অনেক বড় (সর্বোচ্চ ৯ MB)" };

    const input = Buffer.from(await file.arrayBuffer());
    const img = sharp(input).rotate();
    const buf =
      kind === "icon"
        ? await img.resize({ width: 256, height: 256, fit: "inside", withoutEnlargement: true }).webp({ quality: 90 }).toBuffer()
        : await img.resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();

    const key = `site-pages/${randomUUID()}.webp`;
    await putObject({ Key: key, Body: buf, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" });
    return { success: true as const, key, url: `/api/page-media/${key}` };
  } catch (error) {
    console.error("uploadSitePageImage error:", error);
    return { success: false as const, message: "ছবি আপলোড করা যায়নি" };
  }
}

/**
 * Remove uploads from an editor session that ended up unused (editor closed
 * without saving, image replaced before saving). Keys any page uses are kept.
 */
export async function discardSitePageUploads(keys: string[]) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const candidates = (Array.isArray(keys) ? keys : []).filter(isOwnImageKey).slice(0, 50);
    if (candidates.length === 0) return { success: true as const };
    const used = await keysInUse();
    await deleteKeys(candidates.filter((k) => !used.has(k)));
    return { success: true as const };
  } catch (error) {
    console.error("discardSitePageUploads error:", error);
    return { success: false as const, message: "মুছে ফেলা যায়নি" };
  }
}
