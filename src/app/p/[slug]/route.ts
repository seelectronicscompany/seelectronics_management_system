import { db } from "@/db/drizzle";
import { sitePages } from "@/db/schema";
import { verifySession } from "@/lib";
import { renderEmbedHtml } from "@/lib/site-pages/embed-parts";
import { renderSitePageHtml } from "@/lib/site-pages/render";
import { normalizePage } from "@/lib/site-pages/types";
import { sitePageMediaBase, sitePagePublicUrl } from "@/lib/site-pages/urls";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * PUBLIC Page Builder page: /p/<slug> (also reached as /page/<slug> via the
 * middleware rewrite, and as seelectronicsbd.com/page/<slug> through the PHP
 * reverse proxy).
 *
 * A route handler (not page.tsx) on purpose: it returns ONE self-contained HTML
 * document — inline CSS, no client JS, no /_next assets and none of the root
 * layout (toasts, fonts, scripts) — so the proxied copy on the main site looks
 * identical. Drafts are only shown to a logged-in admin.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: raw } = await params;
  let slug = "";
  try {
    slug = decodeURIComponent(raw || "").toLowerCase().trim().slice(0, 120);
  } catch {
    slug = "";
  }
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return notFound(request);

  // "<slug>-embed": the page's blocks as a bare HTML fragment, pulled in by the
  // main site's home page (seelectronicsbd.com/page/<slug>-embed).
  if (slug.endsWith("-embed")) return embedFragment(slug.slice(0, -6));

  const embed = EMBEDDED_APPS[slug];
  if (embed) return embedShell(request, embed);

  let row: typeof sitePages.$inferSelect | undefined;
  try {
    [row] = await db.select().from(sitePages).where(eq(sitePages.slug, slug)).limit(1);
  } catch (error) {
    console.error("site page load error:", error);
    return new Response("সাময়িক সমস্যা হয়েছে, একটু পরে আবার চেষ্টা করুন।", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "30" },
    });
  }
  if (!row) return notFound(request);

  const isDraft = row.status !== "published";
  if (isDraft && !(await verifySession(false, "admin"))) return notFound(request);

  const page = normalizePage(row);
  const html = renderSitePageHtml(page, {
    mediaBase: sitePageMediaBase(request.url),
    canonicalUrl: sitePagePublicUrl(page.slug),
    draftNotice: isDraft,
  });

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": isDraft ? "private, no-store" : "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      ...(isDraft ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
    },
  });
}

async function embedFragment(slug: string) {
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "X-Robots-Tag": "noindex",
  };
  try {
    const [row] = slug ? await db.select().from(sitePages).where(eq(sitePages.slug, slug)).limit(1) : [];
    if (!row || row.status !== "published") {
      return new Response("", { status: 200, headers: { ...headers, "Cache-Control": "public, max-age=0, s-maxage=30" } });
    }
    const html = renderEmbedHtml(normalizePage(row), sitePageMediaBase());
    return new Response(html, {
      status: 200,
      headers: { ...headers, "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch (error) {
    console.error("site page embed error:", error);
    return new Response("", { status: 503, headers: { ...headers, "Cache-Control": "no-store" } });
  }
}

/**
 * Interactive pages (they need this app's JS and server actions) that must still
 * be reachable under the main site's address: seelectronicsbd.com/page/<slug>.
 * The proxied document is a tiny shell with a full-screen frame of the real
 * page, so the visitor never sees the admin host in the address bar.
 */
const EMBEDDED_APPS: Record<string, { path: string; title: string; description: string }> = {
  "job-apply": {
    path: "/job-apply",
    title: "অনলাইন চাকরির আবেদন ফর্ম | এস ই ইলেকট্রনিকস বিডি",
    description: "এস ই ইলেকট্রনিকস বিডি-তে চাকরির জন্য অনলাইনে আবেদন করুন। আবেদন করতে কোনো টাকা লাগে না।",
  },
  "job-track": {
    path: "/job-track",
    title: "আবেদনের অবস্থা দেখুন | এস ই ইলেকট্রনিকস বিডি",
    description: "আবেদন নম্বর ও মোবাইল নম্বর দিয়ে আপনার চাকরির আবেদনের বর্তমান অবস্থা দেখুন।",
  },
};

function embedShell(request: Request, app: { path: string; title: string; description: string }) {
  const src = `${sitePageMediaBase(request.url)}${app.path}`;
  // The query string (?post=…, ?no=…) is copied over in the browser, because the
  // reverse proxy on the main site does not forward it.
  const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="theme-color" content="#0b3d91"><title>${app.title}</title><meta name="description" content="${app.description}"><meta property="og:title" content="${app.title}"><meta property="og:description" content="${app.description}">
<style>html,body{margin:0;height:100%;background:#eef3fb}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style></head>
<body><iframe id="f" title="${app.title}" allow="clipboard-write"></iframe>
<script>document.getElementById("f").src=${JSON.stringify(src)}+location.search;</script>
<noscript><p style="padding:20px;font-family:sans-serif"><a href="${src}">ফর্মটি খুলুন</a></p></noscript></body></html>`;
  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=300" },
  });
}

function notFound(request: Request) {
  const home = sitePageMediaBase(request.url).replace(/^https:\/\/admin\./, "https://");
  const html = `<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="robots" content="noindex"><title>পেজটি পাওয়া যায়নি</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:linear-gradient(145deg,#061b45,#0b3978 42%,#0876a8);font-family:'Hind Siliguri',system-ui,sans-serif;color:#fff;text-align:center;padding:20px}h1{font-size:22px;margin:0 0 8px}p{opacity:.85;font-size:14px;margin:0 0 16px}a{display:inline-block;background:#fff;color:#073b78;font-weight:700;text-decoration:none;padding:9px 18px;border-radius:9px}</style></head>
<body><div><h1>পেজটি পাওয়া যায়নি</h1><p>লিংকটি ভুল অথবা পেজটি সরিয়ে ফেলা হয়েছে।</p><a href="${home || "/"}">হোম পেজে যান</a></div></body></html>`;
  return new Response(html, {
    status: 404,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
