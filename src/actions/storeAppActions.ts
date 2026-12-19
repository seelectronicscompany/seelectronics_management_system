"use server";

import { db } from "@/db/drizzle";
import { storeApps } from "@/db/schema";
import { verifySession } from "@/lib";
import { deleteObject, getObjectUrl, getPresignedPutUrl, putObject } from "@/lib/s3";
import { compressImage } from "@/lib/sharp";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import sharp from "sharp";

// ---------------------------------------------------------------------------
// SE App Store — admin CRUD (+ uploads) and the public read queries.
// Every admin action re-checks the admin session server-side.
// ---------------------------------------------------------------------------

const KEY_PREFIX = "store-apps/";
const APK_CONTENT_TYPE = "application/vnd.android.package-archive";
const MAX_SCREENSHOTS = 6;
const MAX_APK_BYTES = 500 * 1024 * 1024;

const requireAdmin = async () => {
  const s = await verifySession(false, "admin");
  return s ? { userId: s.userId as string } : null;
};

const UNAUTHORIZED = { success: false as const, message: "Unauthorized" };

/** Best-effort signed-URL resolution for an optional object key. */
async function signKey(key: string | null | undefined) {
  if (!key) return null;
  try {
    return await getObjectUrl(key);
  } catch {
    return null;
  }
}

/** Only keys this feature created may be stored (and later deleted). */
const isOwnKey = (key: unknown): key is string =>
  typeof key === "string" && key.startsWith(KEY_PREFIX) && !key.includes("..") && key.length < 500;

const slugify = (v: string) =>
  v
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/g, "");

const clean = (v: unknown, max: number) => {
  const s = String(v ?? "").trim();
  return s ? s.slice(0, max) : null;
};

const isUniqueViolation = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string }; message?: string };
  return (
    err?.code === "23505" ||
    err?.cause?.code === "23505" ||
    /duplicate key|unique constraint/i.test(String(err?.message || ""))
  );
};

const SLUG_TAKEN = "এই লিংক (slug) ইতিমধ্যে অন্য একটি অ্যাপে ব্যবহার হয়েছে। অন্য একটি দিন।";

function revalidateStore(slug?: string | null) {
  revalidatePath("/app-store");
  if (slug) revalidatePath(`/app-store/${slug}`);
  revalidatePath("/app-store-manage");
}

type StoreAppRow = typeof storeApps.$inferSelect;

export type StoreAppAdmin = StoreAppRow & {
  iconUrl: string | null;
  screenshots: { key: string; url: string | null }[];
};

export type StoreAppPublic = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  category: string | null;
  version: string | null;
  sizeLabel: string | null;
  packageName: string | null;
  whatsNew: string | null;
  minAndroid: string | null;
  downloads: number;
  updatedAt: Date;
  hasFile: boolean;
  iconUrl: string | null;
  screenshotUrls: string[];
};

export type StoreAppInput = {
  id?: string | null;
  name: string;
  slug?: string;
  tagline?: string;
  description?: string;
  category?: string;
  iconKey?: string | null;
  screenshotKeys?: string[];
  version?: string;
  sizeLabel?: string;
  packageName?: string;
  apkKey?: string | null;
  apkUrl?: string;
  whatsNew?: string;
  minAndroid?: string;
  isPublished?: boolean;
  sortOrder?: number;
};

async function withUrls(row: StoreAppRow): Promise<StoreAppAdmin> {
  const keys = Array.isArray(row.screenshotKeys) ? row.screenshotKeys : [];
  const [iconUrl, ...shotUrls] = await Promise.all([signKey(row.iconKey), ...keys.map((k) => signKey(k))]);
  return { ...row, iconUrl, screenshots: keys.map((key, i) => ({ key, url: shotUrls[i] ?? null })) };
}

// ------------------------------- Admin -------------------------------------

/** Admin: every app (published or not), in store order. */
export async function getStoreAppsAdmin() {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const rows = await db
      .select()
      .from(storeApps)
      .orderBy(asc(storeApps.sortOrder), desc(storeApps.createdAt))
      .limit(500);
    return { success: true as const, data: await Promise.all(rows.map(withUrls)) };
  } catch (error) {
    console.error("getStoreAppsAdmin error:", error);
    return { success: false as const, message: "অ্যাপের তালিকা লোড করা যায়নি" };
  }
}

/**
 * Admin: upload an icon or a screenshot (same R2 pattern as the lottery
 * banners). Only stores the object and returns its key + signed URL; the key is
 * attached to the app when the form is saved.
 */
export async function uploadStoreAppImage(formData: FormData) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const kind = String(formData.get("kind") || "screenshot") === "icon" ? "icon" : "screenshot";
    const file = formData.get("file") as File | null;
    if (!file || file.size === 0) return { success: false as const, message: "ছবি নির্বাচন করুন" };
    if (!file.type.startsWith("image/")) return { success: false as const, message: "শুধু ছবি আপলোড করা যাবে" };

    const input = Buffer.from(await file.arrayBuffer());
    const buf =
      kind === "icon"
        ? await sharp(input)
            .rotate()
            .resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 90 })
            .toBuffer()
        : await compressImage(input, "product");

    const key = `${KEY_PREFIX}${kind === "icon" ? "icons" : "screenshots"}/${randomUUID()}.webp`;
    await putObject({ Key: key, Body: buf, ContentType: "image/webp" });
    return { success: true as const, key, url: await signKey(key) };
  } catch (error) {
    console.error("uploadStoreAppImage error:", error);
    return { success: false as const, message: "ছবি আপলোড করা যায়নি" };
  }
}

/**
 * Admin: presigned PUT URL so the browser uploads the APK straight to the
 * bucket (APKs are far above the 4.5 MB function body limit). The browser must
 * PUT with the returned `contentType` as its Content-Type header.
 */
export async function getStoreApkUploadUrl(fileName: string, fileSize: number) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const original = String(fileName || "");
    if (!/\.apk$/i.test(original)) return { success: false as const, message: "শুধু .apk ফাইল আপলোড করা যাবে" };
    const size = Number(fileSize) || 0;
    if (size <= 0) return { success: false as const, message: "ফাইলটি খালি" };
    if (size > MAX_APK_BYTES) return { success: false as const, message: "APK সর্বোচ্চ ৫০০ MB হতে পারবে" };

    const safeName =
      original
        .replace(/\.apk$/i, "")
        .replace(/[^A-Za-z0-9._-]+/g, "-")
        .replace(/^[-.]+|[-.]+$/g, "")
        .slice(0, 80) || "app";
    const key = `${KEY_PREFIX}${randomUUID()}-${safeName}.apk`;
    const url = await getPresignedPutUrl(key, APK_CONTENT_TYPE, 60 * 60);
    return { success: true as const, url, key, contentType: APK_CONTENT_TYPE };
  } catch (error) {
    console.error("getStoreApkUploadUrl error:", error);
    return { success: false as const, message: "আপলোড লিংক তৈরি করা যায়নি" };
  }
}

/**
 * Admin: remove uploaded objects that never got attached to an app (form
 * cancelled, file replaced before saving). Keys still referenced by any app are
 * left alone.
 */
export async function discardStoreAppUploads(keys: string[]) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const candidates = (Array.isArray(keys) ? keys : []).filter(isOwnKey).slice(0, 30);
    if (candidates.length === 0) return { success: true as const };

    const rows = await db
      .select({ iconKey: storeApps.iconKey, apkKey: storeApps.apkKey, screenshotKeys: storeApps.screenshotKeys })
      .from(storeApps);
    const inUse = new Set<string>();
    for (const r of rows) {
      if (r.iconKey) inUse.add(r.iconKey);
      if (r.apkKey) inUse.add(r.apkKey);
      for (const k of r.screenshotKeys ?? []) inUse.add(k);
    }
    await Promise.all(
      candidates.filter((k) => !inUse.has(k)).map((k) => deleteObject({ Key: k }).catch(() => {})),
    );
    return { success: true as const };
  } catch (error) {
    console.error("discardStoreAppUploads error:", error);
    return { success: false as const, message: "মুছে ফেলা যায়নি" };
  }
}

/** Admin: create (no id) or update (id) an app. */
export async function saveStoreApp(input: StoreAppInput) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const id = String(input?.id || "").trim() || null;
    const name = String(input?.name || "").trim().slice(0, 150);
    if (!name) return { success: false as const, message: "অ্যাপের নাম দিন" };

    const slug = slugify(String(input?.slug || "")) || slugify(name);
    if (!slug) {
      return {
        success: false as const,
        message: "লিংক (slug) ইংরেজি অক্ষর/সংখ্যা দিয়ে লিখুন, যেমন: se-customer",
      };
    }

    const apkUrl = clean(input?.apkUrl, 2000);
    if (apkUrl && !/^https?:\/\/[^\s]+$/i.test(apkUrl)) {
      return { success: false as const, message: "ডাউনলোড লিংক সঠিক নয় (https:// দিয়ে শুরু হতে হবে)" };
    }

    if (input?.iconKey && !isOwnKey(input.iconKey)) return { success: false as const, message: "আইকন সঠিক নয়" };
    if (input?.apkKey && !isOwnKey(input.apkKey)) return { success: false as const, message: "APK ফাইল সঠিক নয়" };
    const rawShots = Array.isArray(input?.screenshotKeys) ? input.screenshotKeys : [];
    if (rawShots.some((k) => !isOwnKey(k))) return { success: false as const, message: "স্ক্রিনশট সঠিক নয়" };
    const screenshotKeys = Array.from(new Set(rawShots)).slice(0, MAX_SCREENSHOTS);

    const iconKey = input?.iconKey || null;
    const apkKey = input?.apkKey || null;
    const isPublished = input?.isPublished !== false;
    if (isPublished && !apkKey && !apkUrl) {
      return {
        success: false as const,
        message: "প্রকাশ করতে APK ফাইল আপলোড করুন অথবা ডাউনলোড লিংক দিন",
      };
    }

    const sortOrder = Math.max(-100000, Math.min(100000, Math.round(Number(input?.sortOrder) || 0)));

    // Friendly duplicate check first; the unique index is the real guarantee
    // (the insert/update below also maps a unique violation to this message).
    const [clash] = await db
      .select({ id: storeApps.id })
      .from(storeApps)
      .where(id ? and(eq(storeApps.slug, slug), ne(storeApps.id, id)) : eq(storeApps.slug, slug))
      .limit(1);
    if (clash) return { success: false as const, message: SLUG_TAKEN };

    const values = {
      slug,
      name,
      tagline: clean(input?.tagline, 250),
      description: clean(input?.description, 20000),
      category: clean(input?.category, 60),
      iconKey,
      screenshotKeys,
      version: clean(input?.version, 40),
      sizeLabel: clean(input?.sizeLabel, 30),
      packageName: clean(input?.packageName, 150),
      apkKey,
      apkUrl,
      whatsNew: clean(input?.whatsNew, 10000),
      minAndroid: clean(input?.minAndroid, 30),
      isPublished,
      sortOrder,
    };

    let saved: StoreAppRow;
    let staleKeys: string[] = [];
    let oldSlug: string | null = null;

    if (id) {
      const [existing] = await db.select().from(storeApps).where(eq(storeApps.id, id)).limit(1);
      if (!existing) return { success: false as const, message: "অ্যাপটি পাওয়া যায়নি" };
      oldSlug = existing.slug;

      const [row] = await db
        .update(storeApps)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(storeApps.id, id))
        .returning();
      if (!row) return { success: false as const, message: "অ্যাপটি পাওয়া যায়নি" };
      saved = row;

      // Objects the app no longer references are removed from the bucket.
      const keep = new Set<string>([iconKey, apkKey, ...screenshotKeys].filter(Boolean) as string[]);
      staleKeys = [existing.iconKey, existing.apkKey, ...(existing.screenshotKeys ?? [])].filter(
        (k): k is string => !!k && !keep.has(k) && isOwnKey(k),
      );
    } else {
      const [row] = await db.insert(storeApps).values(values).returning();
      saved = row;
    }

    await Promise.all(staleKeys.map((k) => deleteObject({ Key: k }).catch(() => {})));

    revalidateStore(saved.slug);
    if (oldSlug && oldSlug !== saved.slug) revalidatePath(`/app-store/${oldSlug}`);
    return {
      success: true as const,
      data: await withUrls(saved),
      message: id ? "অ্যাপ আপডেট হয়েছে" : "অ্যাপ যুক্ত হয়েছে",
    };
  } catch (error) {
    if (isUniqueViolation(error)) return { success: false as const, message: SLUG_TAKEN };
    console.error("saveStoreApp error:", error);
    return { success: false as const, message: "সংরক্ষণ করা যায়নি" };
  }
}

/** Admin: quick publish / unpublish from the list. */
export async function setStoreAppPublished(id: string, isPublished: boolean) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const [existing] = await db
      .select({ apkKey: storeApps.apkKey, apkUrl: storeApps.apkUrl })
      .from(storeApps)
      .where(eq(storeApps.id, String(id)))
      .limit(1);
    if (!existing) return { success: false as const, message: "অ্যাপটি পাওয়া যায়নি" };
    if (isPublished && !existing.apkKey && !existing.apkUrl) {
      return {
        success: false as const,
        message: "প্রকাশ করতে আগে APK ফাইল আপলোড করুন অথবা ডাউনলোড লিংক দিন",
      };
    }
    const [row] = await db
      .update(storeApps)
      .set({ isPublished: !!isPublished, updatedAt: new Date() })
      .where(eq(storeApps.id, String(id)))
      .returning({ slug: storeApps.slug, isPublished: storeApps.isPublished });
    if (!row) return { success: false as const, message: "অ্যাপটি পাওয়া যায়নি" };
    revalidateStore(row.slug);
    return {
      success: true as const,
      isPublished: row.isPublished,
      message: row.isPublished ? "অ্যাপ প্রকাশ করা হয়েছে" : "অ্যাপ লুকানো হয়েছে",
    };
  } catch (error) {
    console.error("setStoreAppPublished error:", error);
    return { success: false as const, message: "পরিবর্তন করা যায়নি" };
  }
}

/** Admin: change only the sort order (smaller number = shown first). */
export async function setStoreAppSortOrder(id: string, sortOrder: number) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const n = Math.max(-100000, Math.min(100000, Math.round(Number(sortOrder) || 0)));
    const [row] = await db
      .update(storeApps)
      .set({ sortOrder: n, updatedAt: new Date() })
      .where(eq(storeApps.id, String(id)))
      .returning({ slug: storeApps.slug, sortOrder: storeApps.sortOrder });
    if (!row) return { success: false as const, message: "অ্যাপটি পাওয়া যায়নি" };
    revalidateStore(row.slug);
    return { success: true as const, sortOrder: row.sortOrder };
  } catch (error) {
    console.error("setStoreAppSortOrder error:", error);
    return { success: false as const, message: "ক্রম পরিবর্তন করা যায়নি" };
  }
}

/** Admin: delete an app together with its icon, screenshots and uploaded APK. */
export async function deleteStoreApp(id: string) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const [row] = await db.delete(storeApps).where(eq(storeApps.id, String(id))).returning();
    if (!row) return { success: false as const, message: "অ্যাপটি পাওয়া যায়নি" };
    const keys = [row.iconKey, row.apkKey, ...(row.screenshotKeys ?? [])].filter(
      (k): k is string => !!k && isOwnKey(k),
    );
    await Promise.all(keys.map((k) => deleteObject({ Key: k }).catch(() => {})));
    revalidateStore(row.slug);
    return { success: true as const, message: "অ্যাপ মুছে ফেলা হয়েছে" };
  } catch (error) {
    console.error("deleteStoreApp error:", error);
    return { success: false as const, message: "মুছে ফেলা যায়নি" };
  }
}

// ------------------------------- Public ------------------------------------
// No session: these only ever return PUBLISHED apps and never expose object
// keys or the raw download link (downloads go through /app-store/<slug>/download).

async function toPublic(row: StoreAppRow, withScreenshots: boolean): Promise<StoreAppPublic> {
  const keys = withScreenshots && Array.isArray(row.screenshotKeys) ? row.screenshotKeys : [];
  const [iconUrl, ...shots] = await Promise.all([signKey(row.iconKey), ...keys.map((k) => signKey(k))]);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    tagline: row.tagline,
    description: row.description,
    category: row.category,
    version: row.version,
    sizeLabel: row.sizeLabel,
    packageName: row.packageName,
    whatsNew: row.whatsNew,
    minAndroid: row.minAndroid,
    downloads: row.downloads,
    updatedAt: row.updatedAt,
    hasFile: !!(row.apkUrl || row.apkKey),
    iconUrl,
    screenshotUrls: shots.filter((u): u is string => !!u),
  };
}

/** Public: published apps, by sort order then newest. */
export async function getPublishedStoreApps() {
  try {
    const rows = await db
      .select()
      .from(storeApps)
      .where(eq(storeApps.isPublished, true))
      .orderBy(asc(storeApps.sortOrder), desc(storeApps.createdAt))
      .limit(200);
    return { success: true as const, data: await Promise.all(rows.map((r) => toPublic(r, false))) };
  } catch (error) {
    console.error("getPublishedStoreApps error:", error);
    return { success: false as const, message: "অ্যাপ লোড করা যায়নি" };
  }
}

/** Public: one published app by slug (null when missing or unpublished). */
export async function getPublishedStoreApp(slug: string) {
  try {
    const s = String(slug || "").toLowerCase().trim().slice(0, 120);
    if (!s) return { success: true as const, data: null };
    const [row] = await db
      .select()
      .from(storeApps)
      .where(and(eq(storeApps.slug, s), eq(storeApps.isPublished, true)))
      .limit(1);
    return { success: true as const, data: row ? await toPublic(row, true) : null };
  } catch (error) {
    console.error("getPublishedStoreApp error:", error);
    return { success: false as const, message: "অ্যাপ লোড করা যায়নি" };
  }
}
