"use client";

import {
  deleteSitePage,
  duplicateSitePage,
  setSitePageStatus,
  type SitePageSummary,
} from "@/actions/sitePageActions";
import { imageUrl } from "@/lib/site-pages/render";
import { Copy, CopyPlus, ExternalLink, Eye, EyeOff, FileText, LayoutTemplate, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "react-toastify";
import { useOrigin } from "./fields";

/** Keys of SITE_PAGE_TEMPLATES (kept here so the template content is not bundled into this list). */
const TEMPLATE_LINKS: [key: string, label: string][] = [
  ["ips-care", "IPS কেয়ার"],
  ["warranty", "ওয়ারেন্টি"],
  ["job", "নিয়োগ বিজ্ঞপ্তি"],
  ["usage-guide", "ব্যবহারবিধি"],
];

export default function SitePageList({
  initialPages,
  loadError,
  publicBase,
}: {
  initialPages: SitePageSummary[];
  loadError: string | null;
  /** Customer-facing base, e.g. https://seelectronicsbd.com/page */
  publicBase: string;
}) {
  const [pages, setPages] = useState(initialPages);
  const [busyId, setBusyId] = useState<string | null>(null);

  const publicLink = (slug: string) => `${publicBase.replace(/\/+$/, "")}/${slug}`;

  const run = async <T,>(id: string, fn: () => Promise<T>) => {
    setBusyId(id);
    try {
      return await fn();
    } catch {
      toast.error("কাজটি করা যায়নি");
      return null;
    } finally {
      setBusyId(null);
    }
  };

  const toggle = (pg: SitePageSummary) =>
    run(pg.id, async () => {
      const next = pg.status === "published" ? "draft" : "published";
      const res = await setSitePageStatus(pg.id, next);
      if (res.success) {
        setPages((l) => l.map((x) => (x.id === pg.id ? { ...x, status: res.status } : x)));
        toast.success(res.message);
      } else toast.error(res.message);
    });

  const duplicate = (pg: SitePageSummary) =>
    run(pg.id, async () => {
      const res = await duplicateSitePage(pg.id);
      if (res.success) {
        setPages((l) => {
          const i = l.findIndex((x) => x.id === pg.id);
          return [...l.slice(0, i + 1), res.data, ...l.slice(i + 1)];
        });
        toast.success(res.message);
      } else toast.error(res.message);
    });

  const remove = (pg: SitePageSummary) => {
    if (!confirm(`“${pg.title}” পেজটি স্থায়ীভাবে মুছে ফেলা হবে। এটি আর ফেরত আনা যাবে না। নিশ্চিত?`)) return;
    return run(pg.id, async () => {
      const res = await deleteSitePage(pg.id);
      if (res.success) {
        setPages((l) => l.filter((x) => x.id !== pg.id));
        toast.success(res.message);
      } else toast.error(res.message);
    });
  };

  const copyLink = (slug: string) =>
    navigator.clipboard?.writeText(publicLink(slug)).then(
      () => toast.success("লিংক কপি হয়েছে"),
      () => toast.error("কপি করা যায়নি"),
    );

  const origin = useOrigin();

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto">
      <div className="flex flex-col justify-between gap-3 border-b pb-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="inline-flex items-center gap-2 text-xl font-bold">
            <LayoutTemplate size={22} className="text-[#0b3d91]" /> পেজ বিল্ডার
          </h2>
          <p className="mt-0.5 text-xs text-[#5b6784]">
            মোট {pages.length}টি পেজ · প্রকাশিত {pages.filter((p) => p.status === "published").length}টি — প্রকাশিত পেজ
            সাথে সাথে লাইভ হয়
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {TEMPLATE_LINKS.map(([key, label]) => (
            <Link
              key={key}
              href={`/pages-manage/new?template=${key}`}
              title={`“${label}” টেমপ্লেট থেকে নতুন পেজ`}
              className="h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
            >
              <CopyPlus size={15} /> {label} টেমপ্লেট থেকে
            </Link>
          ))}
          <Link
            href="/pages-manage/new"
            className="h-10 rounded-md bg-[#0b3d91] px-4 text-sm font-bold text-white inline-flex items-center gap-1.5 hover:bg-[#1b5fd0]"
          >
            <Plus size={16} /> নতুন পেজ
          </Link>
        </div>
      </div>

      {loadError && <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}

      {pages.length === 0 && !loadError ? (
        <div className="rounded-md border border-dashed border-[#cdd8ec] bg-[#f7f9fd] p-8 text-center">
          <p className="text-sm font-semibold text-[#3d4f72]">এখনো কোনো পেজ তৈরি করা হয়নি।</p>
          <Link
            href="/pages-manage/new"
            className="mt-3 h-10 rounded-md bg-[#0b3d91] px-4 text-sm font-bold text-white inline-flex items-center gap-1.5"
          >
            <Plus size={16} /> প্রথম পেজ তৈরি করুন
          </Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {pages.map((pg) => {
            const busy = busyId === pg.id;
            const live = pg.status === "published";
            const thumb = origin ? imageUrl(pg.heroImage, origin) : "";
            return (
              <li
                key={pg.id}
                className="flex flex-col gap-3 rounded-md border border-[#dfe6f2] bg-white p-3 md:flex-row md:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#dfe6f2] bg-[#eef3fb]">
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <FileText size={22} className="text-[#9aa6bf]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[15px] font-bold">{pg.title}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          live ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {live ? "প্রকাশিত" : "খসড়া"}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#5b6784]" dir="ltr">
                      {publicLink(pg.slug)}
                    </p>
                    <p className="text-xs text-[#3d4f72]">
                      {pg.blockCount}টি সেকশন · আপডেট:{" "}
                      {new Date(pg.updatedAt).toLocaleString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`/p/${pg.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-9 rounded-md border border-[#cdd8ec] bg-white px-3 text-xs font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
                  >
                    <ExternalLink size={14} /> {live ? "লাইভ দেখুন" : "প্রিভিউ"}
                  </a>
                  <button
                    type="button"
                    onClick={() => copyLink(pg.slug)}
                    className="h-9 rounded-md border border-[#cdd8ec] bg-white px-3 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Copy size={14} /> লিংক
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => toggle(pg)}
                    className="h-9 rounded-md border border-[#cdd8ec] bg-white px-3 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="size-3.5 animate-spin" /> : live ? <EyeOff size={14} /> : <Eye size={14} />}
                    {live ? "খসড়া করুন" : "প্রকাশ করুন"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => duplicate(pg)}
                    className="h-9 rounded-md border border-[#cdd8ec] bg-white px-3 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <CopyPlus size={14} /> কপি
                  </button>
                  <Link
                    href={`/pages-manage/${pg.id}`}
                    className="h-9 rounded-md border border-[#cdd8ec] bg-[#eef3fb] px-3 text-xs font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
                  >
                    <Pencil size={14} /> এডিট
                  </Link>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(pg)}
                    className="h-9 rounded-md border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <Trash2 size={14} /> মুছুন
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
