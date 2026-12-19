import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Public chrome of the SE App Store: blue header band + footer. `compact`
 * (detail page) drops the subtitle so the app itself is the first thing seen.
 */
export default function StoreShell({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  return (
    <div lang="bn" className="min-h-screen flex flex-col bg-[#f3f6fb] text-[#16213a]">
      <header className="bg-gradient-to-br from-[#0b3d91] to-[#1b5fd0] text-white">
        <div className={`mx-auto w-full max-w-3xl px-2 ${compact ? "py-2.5" : "py-4 sm:py-6"}`}>
          <Link href="/app-store" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/elecLogo.png"
              alt="SE Electronics"
              className={`${compact ? "size-9" : "size-12"} shrink-0 rounded-md bg-white object-contain p-0.5`}
            />
            <div className="min-w-0 leading-tight">
              <p className="text-[11px] font-medium uppercase tracking-wide text-white/80">SE Electronics</p>
              <p className={`${compact ? "text-base" : "text-xl sm:text-2xl"} font-bold`}>SE App Store</p>
            </div>
          </Link>
          {!compact && (
            <p className="mt-3 text-sm text-white/90">
              এসই ইলেকট্রনিক্সের সকল অফিসিয়াল অ্যান্ড্রয়েড অ্যাপ এক জায়গায় — নিরাপদে ডাউনলোড করুন।
            </p>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-2 py-3">{children}</main>

      <footer className="border-t border-[#dfe6f2] bg-white">
        <div className="mx-auto w-full max-w-3xl px-2 py-3 text-center text-xs text-[#5b6784]">
          © {new Date().getFullYear()} SE Electronics · শুধুমাত্র অফিসিয়াল অ্যাপ
        </div>
      </footer>
    </div>
  );
}
