"use client";

import { useThemeColor } from "@/hooks";
import { JOB_TRACK_URL } from "@/lib/job-applications/constants";
import {
  ArrowLeft,
  Briefcase,
  Check,
  ClipboardCheck,
  Copy,
  FolderOpen,
  Headset,
  PhoneCall,
  ScrollText,
  Search,
  Send,
  ShieldAlert,
} from "lucide-react";
import { useState } from "react";
import { toast } from "react-toastify";
import JobApplicationForm from "./JobApplicationForm";

const KEEP_READY = [
  "সচল মোবাইল নম্বর (যে নম্বরে আপনাকে ফোন করা যাবে)",
  "পাসপোর্ট সাইজ ছবি",
  "জাতীয় পরিচয়পত্র / জন্ম নিবন্ধন",
  "জীবনবৃত্তান্ত (CV) — থাকলে",
  "শিক্ষাগত যোগ্যতার তথ্য",
];

const TERMS = [
  "ফর্মের সব তথ্য সঠিক ও সত্য দিতে হবে।",
  "ভুল বা মিথ্যা তথ্য দিলে আবেদন বাতিল বলে গণ্য হবে।",
  "শুধু বাছাইকৃত প্রার্থীদের ফোনে ইন্টারভিউর জন্য ডাকা হবে।",
  "এক পদে একবারই আবেদন করুন।",
  "কর্তৃপক্ষ যেকোনো আবেদন গ্রহণ বা বাতিলের অধিকার রাখে।",
];

const BN = "০১২৩৪৫৬৭৮৯";
const bn = (n: number) => String(n).replace(/\d/g, (d) => BN[Number(d)]);

export function AppHeader({ hotline }: { hotline: string }) {
  return (
    <header className="bg-[#0b3d91] bg-[radial-gradient(120%_90%_at_10%_0%,#1b5fd0_0%,#0b3d91_55%,#072a66_100%)] text-white">
      <div className="max-w-[720px] mx-auto px-3 h-[56px] flex items-center gap-2.5">
        <span className="flex flex-col leading-tight min-w-0 flex-1">
          <span className="text-[16px] font-extrabold truncate">SE Electronics</span>
          <span className="text-[10.5px] text-white/85 font-medium truncate">Smart Solution &nbsp;Better Life</span>
        </span>
        <a href={`tel:${hotline}`} className="inline-flex items-center gap-1.5 text-[11px] font-bold leading-tight">
          <Headset size={20} />
          <span>
            হটলাইন
            <br />
            {hotline}
          </span>
        </a>
      </div>
    </header>
  );
}

export function CardHead({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-2.5 bg-[#eef4fd] border-b border-[#dfe8f7]">
      <span className="size-7 rounded-full bg-[#0b3d91] text-white flex items-center justify-center shrink-0">{icon}</span>
      <span className="text-[16px] font-bold text-[#0b3d91]">{title}</span>
    </div>
  );
}

function SuccessDialog({ applicationNo, backUrl, backLabel }: { applicationNo: string; backUrl: string; backLabel: string }) {
  const copy = () =>
    navigator.clipboard?.writeText(applicationNo).then(
      () => toast.success("আবেদন নম্বর কপি হয়েছে"),
      () => toast.error("কপি করা যায়নি"),
    );
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-success-title"
      className="fixed inset-0 z-[90] bg-[#0b3d91]/30 backdrop-blur-[2px] flex items-center justify-center p-3 overflow-y-auto"
    >
      <div className="w-full max-w-[420px] rounded-md bg-white border border-[#dfe6f2] px-4 pt-6 pb-4 flex flex-col items-center gap-3 text-center shadow-[0_20px_50px_rgba(11,61,145,0.25)] animate-[jobPop_.35s_ease-out]">
        <span className="relative size-24 flex items-center justify-center">
          <span className="absolute inset-0 rounded-full bg-[#e9f9ef]" />
          <span className="relative size-[68px] rounded-full border-[5px] border-[#1a9c4b] bg-white flex items-center justify-center">
            <Check size={34} strokeWidth={3.5} className="text-[#1a9c4b]" />
          </span>
        </span>

        <h2 id="job-success-title" className="text-[clamp(19px,5.6vw,23px)] font-extrabold leading-snug text-[#0b2a66]">
          আপনার আবেদন জমা হয়েছে
        </h2>

        <div className="w-full rounded-md bg-[#eef4fd] border border-dashed border-[#9dbdf0] px-3 py-2.5 flex flex-col items-center gap-1">
          <span className="text-[12px] font-bold text-[#5b6784]">আপনার আবেদন নম্বর</span>
          <span className="text-[26px] font-extrabold tracking-[0.08em] text-[#0b3d91] leading-none" dir="ltr">
            {applicationNo}
          </span>
          <button
            type="button"
            onClick={copy}
            className="mt-1 h-8 rounded-md border border-[#cfe0fb] bg-white px-3 text-[12px] font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
          >
            <Copy size={13} /> নম্বরটি কপি করুন
          </button>
        </div>

        <p className="text-[13px] leading-relaxed font-medium text-[#3d4a63]">
          নম্বরটি লিখে বা স্ক্রিনশট নিয়ে রাখুন — এই নম্বর ও আপনার মোবাইল নম্বর দিয়ে যেকোনো সময় আবেদনের অবস্থা দেখতে পারবেন। আপনার তথ্য যাচাই করে বাছাইকৃত প্রার্থীদের ফোনে ইন্টারভিউর জন্য ডাকা হবে। আবেদনের জন্য
          কাউকে কোনো টাকা দেবেন না।
        </p>

        {/* target="_top": the form may be shown inside an iframe on the main site. */}
        <a
          href={`${JOB_TRACK_URL}?no=${encodeURIComponent(applicationNo)}`}
          target="_top"
          className="w-full h-12 rounded-md bg-[linear-gradient(90deg,#1f7cf0,#0b3d91)] text-white text-[15px] font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(31,124,240,0.35)] active:scale-[0.98] transition-transform"
        >
          <Search size={18} />
          আবেদনের অবস্থা দেখুন
        </a>
        <a
          href={backUrl}
          target="_top"
          className="w-full h-11 rounded-md border border-[#cfe0fb] bg-white text-[#0b3d91] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
        >
          <ArrowLeft size={17} />
          {backLabel}
        </a>
      </div>
      <style>{`@keyframes jobPop{0%{transform:scale(.9);opacity:0}100%{transform:scale(1);opacity:1}}`}</style>
    </div>
  );
}

export default function JobApplyPage({
  pageSlug,
  posts,
  initialPost,
  hotline,
  backUrl,
  backLabel,
}: {
  pageSlug: string;
  posts: string[];
  initialPost: string;
  hotline: string;
  backUrl: string;
  backLabel: string;
}) {
  useThemeColor("#0b3d91");
  const [isAgreed, setIsAgreed] = useState(false);
  const [showGuidelines, setShowGuidelines] = useState(true);
  const [applicationNo, setApplicationNo] = useState<string | null>(null);

  const start = () => {
    setShowGuidelines(false);
    window.scrollTo({ top: 0 });
  };

  const hero = (
    <section className="relative overflow-hidden rounded-md bg-[linear-gradient(105deg,#0a2f70_0%,#1259c9_60%,#1f7cf0_100%)] text-white p-3.5 shadow-[0_10px_30px_rgba(10,47,112,0.30)]">
      <span className="absolute -right-10 -top-12 size-44 rounded-full bg-white/10" />
      <span className="absolute -left-8 -bottom-14 size-32 rounded-full bg-white/5" />
      <div className="relative flex items-center gap-3">
        <span className="size-12 rounded-full bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
          <Briefcase size={24} />
        </span>
        <span className="flex flex-col gap-0.5 leading-tight min-w-0">
          <span className="text-[13px] font-medium text-white/85">এস ই ইলেকট্রনিকস বিডি</span>
          <h1 className="text-[clamp(18px,5.4vw,23px)] font-bold leading-snug">অনলাইন চাকরির আবেদন ফর্ম</h1>
        </span>
      </div>
    </section>
  );

  const footer = <p className="text-center text-[11px] font-bold text-[#9aa4b8]">© SE Electronics BD, All Rights Reserved.</p>;

  if (showGuidelines) {
    return (
      <div className="min-h-screen bg-[#eef3fb] text-[#16213a] pb-6">
        <AppHeader hotline={hotline} />
        <div className="px-2 pt-2 flex flex-col gap-2.5 max-w-[720px] mx-auto">
          {hero}

          <section className="rounded-md bg-white border border-[#dfe6f2] overflow-hidden shadow-[0_4px_14px_rgba(11,61,145,0.06)]">
            <CardHead icon={<ScrollText size={15} />} title="আবেদনের নির্দেশিকা ও শর্তাবলি" />
            <div className="p-3 flex flex-col gap-4">
              <p className="text-[13px] leading-relaxed text-[#3d4a63]">
                ফর্ম পূরণ করতে ২–৩ মিনিট সময় লাগবে। শুরু করার আগে নিচের বিষয়গুলো পড়ে নিন।
              </p>

              <div className="flex flex-col gap-2">
                <h2 className="flex items-center gap-2 text-[14.5px] font-extrabold text-[#0b3d91]">
                  <FolderOpen size={17} /> যা সাথে রাখবেন
                </h2>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {KEEP_READY.map((text) => (
                    <li key={text} className="flex items-start gap-2 p-2 rounded-md bg-[#f5f8fd] border border-[#eef1f6]">
                      <span className="size-5 rounded-full bg-[#1f7cf0] text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Check size={12} strokeWidth={3} />
                      </span>
                      <span className="text-[13.5px] font-medium leading-snug">{text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col gap-2 border-t border-[#eef1f6] pt-3.5">
                <h2 className="flex items-center gap-2 text-[14.5px] font-extrabold text-[#0b3d91]">
                  <ClipboardCheck size={17} /> শর্তাবলি
                </h2>
                <ol className="flex flex-col gap-1.5">
                  {TERMS.map((text, i) => (
                    <li key={text} className="flex items-start gap-2.5">
                      <span className="size-[22px] rounded-full bg-[#e8f1ff] text-[#0b3d91] text-[12px] font-extrabold flex items-center justify-center shrink-0 mt-px">
                        {bn(i + 1)}
                      </span>
                      <span className="text-[13.5px] font-medium leading-relaxed text-[#26324d]">{text}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-md bg-[#fff7e6] border border-[#f3d99a] p-2.5 flex items-start gap-2.5">
                <ShieldAlert size={20} className="text-[#b86a00] shrink-0 mt-0.5" />
                <p className="text-[13px] leading-relaxed font-medium text-[#5c3b00]">
                  <strong className="font-extrabold">আবেদন করতে কোনো টাকা লাগে না।</strong> কেউ চাকরি দেওয়ার নামে টাকা চাইলে হটলাইনে
                  জানান:{" "}
                  <a href={`tel:${hotline}`} className="inline-flex items-center gap-1 font-extrabold text-[#0b3d91] underline underline-offset-2">
                    <PhoneCall size={13} />
                    {hotline}
                  </a>
                </p>
              </div>
            </div>
          </section>

          <label className="rounded-md bg-[#e8f1ff] border border-[#cfe0fb] p-3 flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              className="size-5 mt-0.5 accent-[#1f7cf0] shrink-0"
              checked={isAgreed}
              onChange={(e) => setIsAgreed(e.target.checked)}
            />
            <span className="text-[14px] font-medium leading-snug">
              আমি উপরের নির্দেশিকা ও শর্তাবলি পড়েছি এবং এতে সম্মত আছি। আমি সঠিক তথ্য দিতে অঙ্গীকার করছি।
            </span>
          </label>

          <button
            type="button"
            className="h-12 rounded-md bg-[linear-gradient(90deg,#0b3d91,#1f7cf0)] text-white text-[15px] font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(31,124,240,0.35)] disabled:opacity-40 disabled:shadow-none active:scale-[0.98] transition-all"
            disabled={!isAgreed}
            onClick={start}
          >
            <Send size={18} />
            আবেদন শুরু করুন
          </button>
          {!isAgreed && (
            <p className="text-[12px] text-[#5b6784] text-center font-medium">শুরু করতে উপরের বক্সে টিক দিন।</p>
          )}

          <a href={backUrl} className="self-center inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#1f5fc9] py-1">
            <ArrowLeft size={14} />
            {backLabel}
          </a>
          {footer}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#eef3fb] text-[#16213a] pb-6">
      <AppHeader hotline={hotline} />
      <div className="px-2 pt-2 flex flex-col gap-2.5 max-w-[720px] mx-auto">
        {hero}
        <p className="rounded-md bg-white border border-[#dfe6f2] px-2.5 py-2 text-[13px] font-medium text-[#3d4a63] text-center">
          <span className="text-[#e0243f] font-extrabold">*</span> চিহ্নিত ঘরগুলো অবশ্যই পূরণ করতে হবে
        </p>
        <JobApplicationForm
          pageSlug={pageSlug}
          posts={posts}
          initialPost={initialPost}
          onSubmitted={(no) => setApplicationNo(no)}
        />
        {footer}
      </div>

      {applicationNo && <SuccessDialog applicationNo={applicationNo} backUrl={backUrl} backLabel={backLabel} />}
    </div>
  );
}
