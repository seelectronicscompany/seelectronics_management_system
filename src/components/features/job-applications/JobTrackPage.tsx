"use client";

import { trackJobApplication, type JobTrackResult } from "@/actions/jobApplicationActions";
import { useThemeColor } from "@/hooks";
import {
  JOB_APPLY_PUBLIC_URL,
  JOB_PIPELINE,
  JOB_STATUS_HINTS,
  JOB_STATUS_LABELS,
} from "@/lib/job-applications/constants";
import { Check, CircleX, ClipboardList, FilePlus2, Loader2, PhoneCall, Search, UserRound } from "lucide-react";
import { useState, useTransition } from "react";
import { AppHeader, CardHead } from "./JobApplyPage";

const fmtDate = (d: Date | string | null) => {
  if (!d) return "";
  const date = new Date(d);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });
};

const fieldCls =
  "h-12 w-full rounded-md border border-[#cdd8ec] bg-white px-3 text-[16px] font-bold text-[#16213a] outline-none placeholder:font-medium placeholder:text-[#9aa4b8] focus:border-[#1f7cf0] focus:ring-2 focus:ring-[#1f7cf0]/20";

function Info({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11.5px] font-bold text-[#5b6784]">{label}</dt>
      <dd className="text-[14.5px] font-bold leading-snug text-[#16213a] break-words" dir={ltr ? "ltr" : undefined}>
        {value}
      </dd>
    </div>
  );
}

/** Vertical timeline of the pipeline: done (green) / current (blue) / upcoming (grey). */
function Timeline({ result }: { result: JobTrackResult }) {
  const currentIndex = Math.max(0, (JOB_PIPELINE as readonly string[]).indexOf(result.status));
  const finished = result.status === "hired";
  const currentDate = fmtDate(result.statusUpdatedAt ?? result.createdAt);

  return (
    <ol className="flex flex-col">
      {JOB_PIPELINE.map((step, i) => {
        const isLast = i === JOB_PIPELINE.length - 1;
        const isCurrent = i === currentIndex;
        const done = i < currentIndex || (isCurrent && finished);
        const upcoming = i > currentIndex;
        return (
          <li key={step} className="flex gap-3" aria-current={isCurrent ? "step" : undefined}>
            <div className="flex flex-col items-center">
              <span
                className={`size-8 rounded-full flex items-center justify-center shrink-0 text-[13px] font-extrabold ${
                  done
                    ? "bg-[#1a9c4b] text-white"
                    : isCurrent
                      ? "bg-[#1f7cf0] text-white ring-4 ring-[#1f7cf0]/20"
                      : "bg-[#eef1f6] text-[#9aa4b8] border border-[#dfe6f2]"
                }`}
              >
                {done ? <Check size={17} strokeWidth={3.5} /> : isCurrent ? <span className="size-2.5 rounded-full bg-white" /> : null}
              </span>
              {!isLast && <span className={`w-0.5 flex-1 min-h-5 ${i < currentIndex ? "bg-[#1a9c4b]" : "bg-[#dfe6f2]"}`} />}
            </div>
            <div className={`min-w-0 flex-1 ${isLast ? "" : "pb-4"} pt-1`}>
              <p
                className={`text-[15px] leading-tight ${
                  upcoming ? "font-semibold text-[#9aa4b8]" : isCurrent ? "font-extrabold text-[#0b3d91]" : "font-bold text-[#16213a]"
                } ${isCurrent && finished ? "!text-[#12753a]" : ""}`}
              >
                {JOB_STATUS_LABELS[step]}
                {isCurrent && !finished && (
                  <span className="ml-2 rounded-md bg-[#e8f1ff] px-1.5 py-0.5 align-middle text-[10.5px] font-extrabold text-[#0b3d91]">
                    বর্তমান অবস্থা
                  </span>
                )}
              </p>
              {isCurrent && (
                <div
                  className={`mt-1.5 rounded-md border px-2.5 py-2 ${
                    finished ? "border-[#bfe8cf] bg-[#e9f9ef]" : "border-[#cfe0fb] bg-[#eef4fd]"
                  }`}
                >
                  <p className={`text-[13.5px] font-medium leading-relaxed ${finished ? "text-[#0f5c2e]" : "text-[#26324d]"}`}>
                    {JOB_STATUS_HINTS[step]}
                  </p>
                  {currentDate && <p className="mt-0.5 text-[11.5px] font-bold text-[#5b6784]">তারিখ: {currentDate}</p>}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function JobTrackPage({ initialNo, hotline }: { initialNo: string; hotline: string }) {
  useThemeColor("#0b3d91");
  const [applicationNo, setApplicationNo] = useState(initialNo);
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<JobTrackResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    if (!applicationNo.trim() || !phone.trim()) {
      setError("আবেদন নম্বর ও মোবাইল নম্বর দুটোই লিখুন।");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const res = await trackJobApplication(applicationNo, phone);
        if (res.success) {
          setResult(res.data);
        } else {
          setResult(null);
          setError(res.message);
        }
      } catch {
        setResult(null);
        setError("এই মুহূর্তে অবস্থা দেখানো যাচ্ছে না। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।");
      }
    });
  };

  return (
    <div className="min-h-screen bg-[#eef3fb] text-[#16213a] pb-6">
      <AppHeader hotline={hotline} />
      <div className="px-2 pt-2 flex flex-col gap-2.5 max-w-[720px] mx-auto">
        <section className="relative overflow-hidden rounded-md bg-[linear-gradient(105deg,#0a2f70_0%,#1259c9_60%,#1f7cf0_100%)] text-white p-3.5 shadow-[0_10px_30px_rgba(10,47,112,0.30)]">
          <span className="absolute -right-10 -top-12 size-44 rounded-full bg-white/10" />
          <span className="absolute -left-8 -bottom-14 size-32 rounded-full bg-white/5" />
          <div className="relative flex items-center gap-3">
            <span className="size-12 rounded-full bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <ClipboardList size={24} />
            </span>
            <span className="flex flex-col gap-0.5 leading-tight min-w-0">
              <span className="text-[13px] font-medium text-white/85">এস ই ইলেকট্রনিকস বিডি</span>
              <h1 className="text-[clamp(18px,5.4vw,23px)] font-bold leading-snug">আবেদনের অবস্থা দেখুন</h1>
            </span>
          </div>
        </section>

        <section className="rounded-md bg-white border border-[#dfe6f2] overflow-hidden shadow-[0_4px_14px_rgba(11,61,145,0.06)]">
          <CardHead icon={<Search size={15} />} title="আপনার আবেদন খুঁজুন" />
          <form onSubmit={submit} className="p-3 flex flex-col gap-3" noValidate>
            <p className="text-[13px] leading-relaxed text-[#3d4a63]">
              আবেদন করার পর পাওয়া আবেদন নম্বর এবং আবেদনে দেওয়া মোবাইল নম্বরটি লিখুন।
            </p>
            <label className="flex flex-col gap-1">
              <span className="text-[13.5px] font-bold text-[#26324d]">আবেদন নম্বর</span>
              <input
                name="applicationNo"
                value={applicationNo}
                onChange={(e) => setApplicationNo(e.target.value.toUpperCase())}
                placeholder="JOB-XXXXXX"
                maxLength={20}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                dir="ltr"
                className={`${fieldCls} tracking-[0.06em]`}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[13.5px] font-bold text-[#26324d]">মোবাইল নম্বর</span>
              <input
                name="phone"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                maxLength={20}
                autoComplete="tel"
                dir="ltr"
                className={fieldCls}
              />
            </label>

            {error && (
              <p role="alert" className="rounded-md border border-[#f5c2c7] bg-[#fdecee] px-2.5 py-2 text-[13.5px] font-bold text-[#b4232f]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="h-12 rounded-md bg-[linear-gradient(90deg,#0b3d91,#1f7cf0)] text-white text-[15px] font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(31,124,240,0.35)] disabled:opacity-60 disabled:shadow-none active:scale-[0.98] transition-all"
            >
              {pending ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
              {pending ? "খোঁজা হচ্ছে…" : "অবস্থা দেখুন"}
            </button>
          </form>
        </section>

        {result && (
          <section
            aria-live="polite"
            className="rounded-md bg-white border border-[#dfe6f2] overflow-hidden shadow-[0_4px_14px_rgba(11,61,145,0.06)]"
          >
            <CardHead icon={<UserRound size={15} />} title="আবেদনের তথ্য" />
            <div className="p-3 flex flex-col gap-4">
              <dl className="grid grid-cols-2 gap-x-3 gap-y-3">
                <Info label="নাম" value={result.name} />
                <Info label="পদ" value={result.post} />
                <Info label="আবেদন নম্বর" value={result.applicationNo} ltr />
                <Info label="আবেদনের তারিখ" value={fmtDate(result.createdAt)} />
              </dl>

              <div className="border-t border-[#eef1f6] pt-3.5">
                {result.status === "rejected" ? (
                  <div className="rounded-md border border-[#f5c2c7] bg-[#fdecee] p-3 flex items-start gap-2.5">
                    <CircleX size={22} className="text-[#d32f3f] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex flex-col gap-1.5">
                      <h2 className="text-[15.5px] font-extrabold leading-snug text-[#b4232f]">আপনার আবেদনটি বাতিল করা হয়েছে</h2>
                      {result.rejectReason && (
                        <p className="text-[13.5px] font-medium leading-relaxed text-[#5c1a20] whitespace-pre-wrap break-words">
                          <strong className="font-extrabold">কারণ:</strong> {result.rejectReason}
                        </p>
                      )}
                      {fmtDate(result.statusUpdatedAt) && (
                        <p className="text-[11.5px] font-bold text-[#8a4a50]">তারিখ: {fmtDate(result.statusUpdatedAt)}</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <h2 className="mb-3 text-[14.5px] font-extrabold text-[#0b3d91]">আবেদনের অগ্রগতি</h2>
                    <Timeline result={result} />
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        <div className="rounded-md bg-[#fff7e6] border border-[#f3d99a] p-2.5 flex items-start gap-2.5">
          <PhoneCall size={18} className="text-[#b86a00] shrink-0 mt-0.5" />
          <p className="text-[13px] leading-relaxed font-medium text-[#5c3b00]">
            কোনো প্রশ্ন থাকলে হটলাইনে কল করুন:{" "}
            <a href={`tel:${hotline}`} className="font-extrabold text-[#0b3d91] underline underline-offset-2">
              {hotline}
            </a>
            । চাকরির জন্য কাউকে কোনো টাকা দেবেন না।
          </p>
        </div>

        <a
          href={JOB_APPLY_PUBLIC_URL}
          target="_top"
          className="self-center inline-flex items-center gap-1.5 text-[13px] font-bold text-[#1f5fc9] py-1"
        >
          <FilePlus2 size={15} />
          নতুন আবেদন করুন
        </a>
        <p className="text-center text-[11px] font-bold text-[#9aa4b8]">© SE Electronics BD, All Rights Reserved.</p>
      </div>
    </div>
  );
}
