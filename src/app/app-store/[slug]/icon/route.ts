import { db } from "@/db/drizzle";
import { storeApps } from "@/db/schema";
import { getObjectUrl } from "@/lib/s3";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * PUBLIC, stable icon URL of a published app (used as the og:image so a shared
 * link keeps its preview: the bucket is private and its signed URLs expire).
 * Redirects to a fresh signed URL; falls back to the SE logo.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: raw } = await params;
  const slug = decodeURIComponent(raw || "").toLowerCase().trim().slice(0, 120);
  let target: string | null = null;
  try {
    const [app] = await db
      .select({ iconKey: storeApps.iconKey })
      .from(storeApps)
      .where(and(eq(storeApps.slug, slug), eq(storeApps.isPublished, true)))
      .limit(1);
    if (app?.iconKey) target = await getObjectUrl(app.iconKey);
  } catch (error) {
    console.error("app-store icon error:", error);
  }
  return new NextResponse(null, {
    status: 302,
    headers: {
      Location: target || new URL("/elecLogo.png", request.url).toString(),
      "Cache-Control": "public, max-age=300",
    },
  });
}
