import { db } from "@/db/drizzle";
import { storeApps } from "@/db/schema";
import { getDownloadUrl } from "@/lib/s3";
import { and, eq, isNotNull, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const notFound = () =>
  new NextResponse("ফাইলটি পাওয়া যায়নি", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

/**
 * PUBLIC download endpoint of the SE App Store. Counts the download with one
 * atomic UPDATE, then redirects to the external link (apkUrl) or, for an
 * uploaded APK, to a short-lived presigned URL of the private bucket that
 * forces a "<slug>-<version>.apk" attachment download.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: raw } = await params;
  const slug = decodeURIComponent(raw || "").toLowerCase().trim().slice(0, 120);
  if (!slug) return notFound();

  try {
    const [app] = await db
      .update(storeApps)
      .set({ downloads: sql`${storeApps.downloads} + 1` })
      .where(
        and(
          eq(storeApps.slug, slug),
          eq(storeApps.isPublished, true),
          or(isNotNull(storeApps.apkUrl), isNotNull(storeApps.apkKey)),
        ),
      )
      .returning({
        slug: storeApps.slug,
        version: storeApps.version,
        apkUrl: storeApps.apkUrl,
        apkKey: storeApps.apkKey,
      });
    if (!app) return notFound();

    let target: string | null = null;
    if (app.apkUrl && /^https?:\/\//i.test(app.apkUrl)) {
      target = app.apkUrl;
    } else if (app.apkKey) {
      const version = (app.version || "").trim().replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
      const filename = `${app.slug}${version ? `-${version}` : ""}.apk`;
      target = await getDownloadUrl(app.apkKey, filename, 10 * 60, "application/vnd.android.package-archive");
    }
    if (!target) return notFound();

    return new NextResponse(null, {
      status: 302,
      headers: { Location: target, "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("app-store download error:", error);
    return new NextResponse("ডাউনলোড শুরু করা যায়নি, একটু পরে আবার চেষ্টা করুন", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
