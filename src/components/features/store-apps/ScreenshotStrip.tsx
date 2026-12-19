"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";

/** Horizontally scrollable screenshots; tap one to view it full screen. */
export default function ScreenshotStrip({ urls, appName }: { urls: string[]; appName: string }) {
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (urls.length === 0) return null;

  return (
    <>
      <div className="-mx-2 flex snap-x gap-2 overflow-x-auto px-2 pb-2">
        {urls.map((url, i) => (
          <button
            key={url}
            type="button"
            onClick={() => setOpen(i)}
            className="shrink-0 snap-start overflow-hidden rounded-md border border-[#dfe6f2] bg-white"
            aria-label={`${appName} স্ক্রিনশট ${i + 1} বড় করে দেখুন`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`${appName} স্ক্রিনশট ${i + 1}`} loading="lazy" className="h-72 w-auto sm:h-96" />
          </button>
        ))}
      </div>

      {open !== null && urls[open] && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2"
          onClick={() => setOpen(null)}
        >
          <button
            type="button"
            onClick={() => setOpen(null)}
            aria-label="বন্ধ করুন"
            className="absolute right-2 top-2 flex size-10 items-center justify-center rounded-md bg-white/15 text-white"
          >
            <X size={22} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={urls[open]}
            alt={`${appName} স্ক্রিনশট ${open + 1}`}
            className="max-h-full max-w-full rounded-md object-contain"
          />
        </div>
      )}
    </>
  );
}
