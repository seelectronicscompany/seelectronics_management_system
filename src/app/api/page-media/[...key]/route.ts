import { getObject } from "@/lib/s3";
import { isOwnImageKey } from "@/lib/site-pages/types";

export const dynamic = "force-dynamic";

/**
 * PUBLIC image proxy for Page Builder uploads: /api/page-media/site-pages/<uuid>.webp
 * The bucket is private (and signed URLs expire), so pages reference this stable
 * absolute URL. Keys are random + immutable, so the response is cached for a year
 * (Vercel CDN + browser). Lives under /api so the middleware (bot blocking)
 * never touches it — link-preview bots must be able to fetch og:image.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  const key = (parts || []).map((p) => decodeURIComponent(p)).join("/");
  if (!isOwnImageKey(key)) return new Response("Not found", { status: 404 });

  try {
    const obj = await getObject({ Key: key });
    if (!obj.Body) return new Response("Not found", { status: 404 });
    const body = obj.Body.transformToWebStream();
    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": obj.ContentType || "image/webp",
        ...(obj.ContentLength ? { "Content-Length": String(obj.ContentLength) } : {}),
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    const name = (error as { name?: string })?.name;
    if (name === "NoSuchKey" || name === "NotFound") {
      return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
    }
    console.error("page-media error:", error);
    return new Response("Error", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
