import { getPublishedStoreApp } from "@/actions/storeAppActions";
import { ScreenshotStrip, StoreAppIcon, StoreShell } from "@/components/features/store-apps";
import { ChevronLeft, Download, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

export const dynamic = "force-dynamic";

// generateMetadata and the page share one lookup per request.
const loadApp = cache(async (rawSlug: string) => {
  let slug = rawSlug;
  try {
    slug = decodeURIComponent(rawSlug);
  } catch {
    /* keep the raw value */
  }
  return getPublishedStoreApp(slug);
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await loadApp(slug);
  const app = res.success ? res.data : null;
  if (!app) return { title: "অ্যাপটি পাওয়া যায়নি | SE App Store", robots: { index: false, follow: false } };

  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");

  const title = `${app.name} — ডাউনলোড | SE App Store`;
  const description =
    app.tagline ||
    (app.description || "").replace(/\s+/g, " ").trim().slice(0, 160) ||
    `${app.name} অ্যান্ড্রয়েড অ্যাপ ডাউনলোড করুন — SE Electronics।`;
  // Stable URL (redirects to a fresh signed URL) so previews do not expire.
  const image = `/app-store/${app.slug}/icon`;

  return {
    ...(host ? { metadataBase: new URL(`${proto}://${host}`) } : {}),
    title,
    description,
    alternates: { canonical: `/app-store/${app.slug}` },
    openGraph: {
      title: app.name,
      description,
      siteName: "SE App Store",
      type: "website",
      url: `/app-store/${app.slug}`,
      images: [{ url: image, alt: app.name }],
    },
    twitter: { card: "summary", title: app.name, description, images: [image] },
  };
}

/** PUBLIC (no login): one app's detail page. 404 when missing or unpublished. */
export default async function AppStoreDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const res = await loadApp(slug);
  if (!res.success) throw new Error(res.message);
  const app = res.data;
  if (!app) notFound();

  const version = app.version ? app.version.replace(/^v/i, "") : null;
  const facts: { label: string; value: string }[] = [
    version ? { label: "ভার্সন", value: version } : null,
    app.sizeLabel ? { label: "সাইজ", value: app.sizeLabel } : null,
    app.minAndroid ? { label: "অ্যান্ড্রয়েড", value: app.minAndroid } : null,
    { label: "ডাউনলোড", value: app.downloads.toLocaleString("bn-BD") },
  ].filter((f): f is { label: string; value: string } => !!f);

  return (
    <StoreShell compact>
      <Link href="/app-store" className="mb-2 inline-flex items-center gap-0.5 text-sm font-semibold text-[#0b3d91]">
        <ChevronLeft size={16} /> সকল অ্যাপ
      </Link>

      <article className="flex flex-col gap-3">
        <section className="rounded-md border border-[#dfe6f2] bg-white p-3">
          <div className="flex items-center gap-3">
            <StoreAppIcon url={app.iconUrl} name={app.name} className="size-20 text-3xl sm:size-24" />
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold leading-snug">{app.name}</h1>
              {app.tagline && <p className="mt-0.5 text-sm text-[#5b6784]">{app.tagline}</p>}
              {app.category && (
                <span className="mt-1.5 inline-block rounded-md bg-[#eef3fb] px-2 py-0.5 text-xs font-semibold text-[#0b3d91]">
                  {app.category}
                </span>
              )}
            </div>
          </div>

          <dl
            className="mt-3 grid divide-x divide-[#dfe6f2] rounded-md border border-[#dfe6f2] text-center"
            style={{ gridTemplateColumns: `repeat(${facts.length}, minmax(0, 1fr))` }}
          >
            {facts.map((f) => (
              <div key={f.label} className="px-1 py-2">
                <dd className="truncate text-sm font-bold">{f.value}</dd>
                <dt className="text-[11px] text-[#5b6784]">{f.label}</dt>
              </div>
            ))}
          </dl>

          {app.hasFile ? (
            // Plain <a>: the download route must never be prefetched (it counts downloads).
            <a
              href={`/app-store/${app.slug}/download`}
              rel="nofollow"
              className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-[#0b3d91] text-base font-bold text-white active:bg-[#1b5fd0]"
            >
              <Download size={20} /> ডাউনলোড করুন{app.sizeLabel ? ` (${app.sizeLabel})` : ""}
            </a>
          ) : (
            <p className="mt-3 rounded-md bg-[#eef3fb] p-3 text-center text-sm font-semibold text-[#3d4f72]">
              ডাউনলোড ফাইল শীঘ্রই আসছে
            </p>
          )}
          <p className="mt-2 flex items-center justify-center gap-1 text-xs text-[#5b6784]">
            <ShieldCheck size={14} className="text-emerald-600" /> SE Electronics-এর অফিসিয়াল অ্যাপ
          </p>
        </section>

        {app.screenshotUrls.length > 0 && (
          <section className="rounded-md border border-[#dfe6f2] bg-white p-3">
            <h2 className="mb-2 text-base font-bold">স্ক্রিনশট</h2>
            <ScreenshotStrip urls={app.screenshotUrls} appName={app.name} />
          </section>
        )}

        {app.description && (
          <section className="rounded-md border border-[#dfe6f2] bg-white p-3">
            <h2 className="mb-1.5 text-base font-bold">অ্যাপ সম্পর্কে</h2>
            <p className="whitespace-pre-line break-words text-sm leading-relaxed text-[#2b3a5c]">{app.description}</p>
          </section>
        )}

        {app.whatsNew && (
          <section className="rounded-md border border-[#dfe6f2] bg-white p-3">
            <h2 className="mb-1.5 text-base font-bold">নতুন কী আছে</h2>
            <p className="whitespace-pre-line break-words text-sm leading-relaxed text-[#2b3a5c]">{app.whatsNew}</p>
          </section>
        )}

        <section className="rounded-md border border-[#dfe6f2] bg-white p-3">
          <h2 className="mb-1.5 text-base font-bold">কিভাবে ইনস্টল করবেন</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-[#2b3a5c]">
            <li>উপরের “ডাউনলোড করুন” বাটনে চাপ দিন এবং ডাউনলোড শেষ হওয়া পর্যন্ত অপেক্ষা করুন।</li>
            <li>ডাউনলোড হওয়া APK ফাইলটি ওপেন করুন (নোটিফিকেশন অথবা Downloads ফোল্ডার থেকে)।</li>
            <li>
              ফোন অনুমতি চাইলে <b>Settings</b> এ গিয়ে <b>“Allow from this source / Install unknown apps”</b> চালু
              করুন।
            </li>
            <li>ফিরে এসে <b>Install</b> চাপুন — ইনস্টল শেষে অ্যাপটি ওপেন করুন।</li>
          </ol>
          {app.packageName && (
            <p className="mt-2 break-all text-[11px] text-[#5b6784]">প্যাকেজ: {app.packageName}</p>
          )}
        </section>
      </article>
    </StoreShell>
  );
}
