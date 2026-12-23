"use client";

import { trackJobApplication, type JobTrackResult } from "@/actions/jobApplicationActions";
import { useThemeColor } from "@/hooks";
import {
  JOB_APPLY_PUBLIC_URL,
  JOB_NOTE_STATUSES,
  JOB_SIDE_STATUSES,
  JOB_STATUS_HINTS,
  JOB_STATUS_LABELS,
  JOB_STATUS_TITLES,
  JOB_STEP_DONE,
  type JobApplicationStatus,
} from "@/lib/job-applications/constants";
import {
  BadgeCheck, Check, CircleX, ClipboardList, FileCheck2, FilePlus2, Hourglass, IdCard, Loader2, MapPin, MessagesSquare,
  PhoneCall, Search, Send, UserRound,
} from "lucide-react";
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

const STEP_ICONS: Record<JobApplicationStatus, typeof Send> = {
  pending: Send,
  processing: FileCheck2,
  address_check: MapPin,
  nid_check: IdCard,
  interview: MessagesSquare,
  hired: BadgeCheck,
  waiting_list: Hourglass,
  nid_failed: IdCard,
  address_failed: MapPin,
  rejected: CircleX,
};

type Tone = "blue" | "green" | "red" | "amber";
const toneOf = (s: JobApplicationStatus): Tone =>
  s === "hired" ? "green" : s === "rejected" || JOB_SIDE_STATUSES[s]?.tone === "red" ? "red" : s === "waiting_list" ? "amber" : "blue";

const TONE = {
  blue: { dot: "bg-[#1f7cf0] ring-[#1f7cf0]/20", box: "border-[#bcd6fb] bg-[#eef4fd]", title: "text-[#0b3d91]", text: "text-[#26324d]", chip: "bg-[#1f7cf0]" },
  green: { dot: "bg-[#1a9c4b] ring-[#1a9c4b]/20", box: "border-[#bfe8cf] bg-[#e9f9ef]", title: "text-[#12753a]", text: "text-[#0f5c2e]", chip: "bg-[#1a9c4b]" },
  red: { dot: "bg-[#d32f3f] ring-[#d32f3f]/20", box: "border-[#f5c2c7] bg-[#fdecee]", title: "text-[#b4232f]", text: "text-[#5c1a20]", chip: "bg-[#d32f3f]" },
  amber: { dot: "bg-[#d98a00] ring-[#d98a00]/20", box: "border-[#f3d99a] bg-[#fff7e6]", title: "text-[#8a5a00]", text: "text-[#5c3b00]", chip: "bg-[#d98a00]" },
} as const;

/**
 * Timeline of the steps the admin has set so far (oldest first). Earlier steps
 * are green with a one-line sub-title; the last one is the current status with
 * its full text, note and date. Steps not reached yet are NOT listed.
 */
function Timeline({ result }: { result: JobTrackResult }) {
  const steps = result.steps;
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => {
        const isLast = i === steps.length - 1;
        const tone = isLast ? toneOf(s.status) : "green";
        const c = TONE[tone];
        const Icon = STEP_ICONS[s.status];
        const past = !isLast;
        const cfg = JOB_NOTE_STATUSES[s.status];
        const date = fmtDate(s.at);
        const body = past
          ? JOB_STEP_DONE[s.status] || JOB_STATUS_TITLES[s.status]
          : s.status === "hired"
            ? JOB_STATUS_HINTS.hired.replace("আপনাকে নিয়োগের জন্য", `আপনাকে “${result.post}” পদে নিয়োগের জন্য`)
            : JOB_STATUS_HINTS[s.status];
        return (
          <li key={`${s.status}-${i}`} className="flex gap-3" aria-current={isLast ? "step" : undefined}>
            <div className="flex flex-col items-center">
              <span
                className={`size-10 rounded-full flex items-center justify-center shrink-0 text-white ${c.dot} ${
                  isLast ? "ring-4 shadow-[0_4px_12px_rgba(11,61,145,0.25)]" : "shadow-[0_4px_10px_rgba(26,156,75,0.30)]"
                }`}
              >
                {past ? <Check size={19} strokeWidth={3.2} /> : <Icon size={18} />}
              </span>
              {!isLast && <span className="w-0.5 flex-1 min-h-4 bg-[#1a9c4b]" />}
            </div>
            <div className={`min-w-0 flex-1 ${isLast ? "" : "pb-3.5"}`}>
              <div className={`rounded-lg border px-3 py-2.5 ${past ? "border-[#cfeedb] bg-[#f1fbf5]" : `${c.box} shadow-[0_4px_12px_rgba(11,61,145,0.08)]`}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-[15.5px] font-extrabold leading-snug ${past ? "text-[#12753a]" : c.title}`}>
                    {past ? JOB_STATUS_LABELS[s.status] : JOB_STATUS_TITLES[s.status]}
                  </p>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold text-white ${past ? "bg-[#1a9c4b]" : c.chip}`}>
                    {past ? "সম্পন্ন" : "বর্তমান অবস্থা"}
                  </span>
                </div>
                <p className={`mt-1 text-[13.5px] font-medium leading-relaxed ${past ? "text-[#2c5c40]" : c.text}`}>{body}</p>
                {isLast && s.note && cfg && (
                  <p className={`mt-2 rounded-md bg-white/70 border border-black/5 px-2.5 py-2 text-[13.5px] font-bold leading-relaxed whitespace-pre-wrap break-words ${c.text}`}>
                    <span className="font-extrabold">{cfg.shown}:</span> {s.note}
                  </p>
                )}
                {date && <p className="mt-1 text-[11.5px] font-bold text-[#5b6784]">তারিখ: {date}</p>}
              </div>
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
              <span className="text-[12.5px] font-medium leading-snug text-white/85">আবেদন নম্বর ও মোবাইল নম্বর দিয়ে প্রতিটি ধাপ দেখুন</span>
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
              <div className="flex items-center gap-3">
                <span className="size-[76px] shrink-0 overflow-hidden rounded-xl border-2 border-[#cfe0fb] bg-[#eef4fd] flex items-center justify-center text-[#7f9bd0] shadow-[0_4px_12px_rgba(11,61,145,0.12)]">
                  {result.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={result.photoUrl} alt="" className="size-full object-cover" />
                  ) : (
                    <UserRound size={34} />
                  )}
                </span>
                <div className="min-w-0 flex flex-col gap-1">
                  <p className="text-[17px] font-extrabold leading-tight text-[#16213a] break-words">{result.name}</p>
                  <p className="text-[13.5px] font-bold text-[#3d4a63] break-words">{result.post}</p>
                  <span
                    className={`self-start rounded-full px-2.5 py-1 text-[12px] font-extrabold text-white ${TONE[toneOf(result.status)].chip}`}
                  >
                    {JOB_STATUS_TITLES[result.status]}
                  </span>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-3 rounded-lg bg-[#f6f9fe] border border-[#e3ebf7] p-2.5">
                <Info label="আবেদন নম্বর" value={result.applicationNo} ltr />
                <Info label="আবেদনের তারিখ" value={fmtDate(result.createdAt)} />
              </dl>

              <div className="border-t border-[#eef1f6] pt-3.5">
                <div className="mb-3">
                  <h2 className="text-[15.5px] font-extrabold leading-tight text-[#0b3d91]">আবেদনের অগ্রগতি</h2>
                  <p className="text-[12.5px] font-medium text-[#5b6784]">আপনার আবেদন এখন পর্যন্ত যে ধাপগুলো পার করেছে।</p>
                </div>
                <Timeline result={result} />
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
