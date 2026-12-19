import { getPublishedStoreApps } from "@/actions/storeAppActions";
import { StoreAppIcon, StoreShell } from "@/components/features/store-apps";
import { Download, PackageOpen } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";

export const dynamic = "force-dynamic";

const TITLE = "SE App Store | SE Electronics";
const DESCRIPTION = "এসই ইলেকট্রনিক্সের সকল অফিসিয়াল অ্যান্ড্রয়েড অ্যাপ এক জায়গায় — নিরাপদে ডাউনলোড করুন।";

export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return {
    ...(host ? { metadataBase: new URL(`${proto}://${host}`) } : {}),
    title: TITLE,
    description: DESCRIPTION,
    openGraph: {
      title: "SE App Store",
      description: DESCRIPTION,
      siteName: "SE App Store",
      type: "website",
      images: [{ url: "/elecLogo.png" }],
    },
    twitter: { card: "summary", title: "SE App Store", description: DESCRIPTION, images: ["/elecLogo.png"] },
  };
}

/** PUBLIC (no login): the SE App Store home — every published app. */
export default async function AppStorePage() {
  const res = await getPublishedStoreApps();
  const apps = res.success ? res.data : [];

  return (
    <StoreShell>
      {!res.success ? (
        <p className="rounded-md border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
          অ্যাপের তালিকা লোড করা যায়নি। একটু পরে আবার চেষ্টা করুন।
        </p>
      ) : apps.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-md border border-[#dfe6f2] bg-white p-8 text-center text-[#5b6784]">
          <PackageOpen size={36} className="text-[#1b5fd0]" />
          <p className="text-sm font-medium">এখনো কোনো অ্যাপ যুক্ত করা হয়নি।</p>
        </div>
      ) : (
        <>
          <h2 className="mb-2 text-sm font-bold text-[#3d4f72]">সকল অ্যাপ ({apps.length.toLocaleString("bn-BD")})</h2>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {apps.map((app) => {
              const meta = [app.version ? `v${app.version.replace(/^v/i, "")}` : null, app.sizeLabel]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={app.id} className="flex items-center gap-3 rounded-md border border-[#dfe6f2] bg-white p-2.5">
                  <Link href={`/app-store/${app.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <StoreAppIcon url={app.iconUrl} name={app.name} className="size-16 text-2xl" />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[15px] font-bold leading-snug">{app.name}</h3>
                      {app.tagline && <p className="line-clamp-2 text-xs text-[#5b6784]">{app.tagline}</p>}
                      {meta && <p className="mt-0.5 text-[11px] font-medium text-[#3d4f72]">{meta}</p>}
                    </div>
                  </Link>
                  {/* Plain <a>: the download route must never be prefetched (it counts downloads). */}
                  <a
                    href={`/app-store/${app.slug}/download`}
                    rel="nofollow"
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md bg-[#0b3d91] px-3 text-sm font-bold text-white active:bg-[#1b5fd0]"
                  >
                    <Download size={16} /> ডাউনলোড
                  </a>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </StoreShell>
  );
}
