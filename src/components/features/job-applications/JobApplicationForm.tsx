"use client";

import { createJobApplication } from "@/actions/jobApplicationActions";
import geoData from "@/assets/data/geo-data.json";
import { compressImage } from "@/lib/compressImage";
import { EDUCATION_OPTIONS, OTHER_POST_VALUE, jobUploadMaxMb } from "@/lib/job-applications/constants";
import clsx from "clsx";
import {
  Banknote,
  Briefcase,
  CalendarDays,
  Check,
  ChevronDown,
  Clock,
  FileText,
  GraduationCap,
  Loader2,
  LucideIcon,
  Mail,
  Map as MapIcon,
  PencilLine,
  Phone,
  Send,
  UploadCloud,
  User,
  Users,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";

/**
 * Public job application form (step 2 of /job-apply). Same visual family as the
 * technician registration form. Submits with a manual FormData call instead of
 * <form action> so the fields are NOT reset when the server returns an error.
 */

const steps = ["পদ", "ব্যক্তিগত", "ঠিকানা", "যোগ্যতা", "ডকুমেন্ট"];
const sectionIds = ["job-post", "job-personal", "job-address", "job-skill", "job-docs"];

const boxCls =
  "w-full h-11 rounded-md border border-[#d9e2f0] bg-white pl-9 pr-2.5 text-[14.5px] font-semibold text-[#16213a] placeholder:font-medium placeholder:text-[#9aa4b8] outline-none focus:border-[#1f7cf0] focus:ring-1 focus:ring-[#1f7cf0]";

const Label = ({ text, req = true }: { text: string; req?: boolean }) => (
  <span className="text-[12.5px] font-bold text-[#16213a]">
    {text} {req ? <span className="text-[#e0243f]">*</span> : <span className="font-medium text-[#8a94a8]">(ঐচ্ছিক)</span>}
  </span>
);

function SectionCard({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-[84px] rounded-md bg-white border border-[#dfe6f2] overflow-hidden shadow-[0_4px_14px_rgba(11,61,145,0.06)]">
      <div className="flex items-center gap-2.5 px-2.5 py-2 bg-[#eef4fd] border-b border-[#dfe8f7]">
        <span className="size-7 rounded-full bg-[#0b3d91] text-white text-[13px] font-extrabold flex items-center justify-center">{n}</span>
        <span className="text-[15px] font-extrabold text-[#0b3d91]">{title}</span>
      </div>
      <div className="p-2.5 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Field({
  icon: Icon,
  label,
  req = true,
  hint,
  className = "",
  ...props
}: { icon: LucideIcon; label: string; req?: boolean; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={clsx("flex flex-col gap-1 min-w-0", className)}>
      <Label text={label} req={req} />
      <span className="relative">
        <Icon size={17} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#1f5fc9] pointer-events-none" />
        <input {...props} required={req} placeholder={props.placeholder ?? `${label} লিখুন`} className={boxCls} />
      </span>
      {hint && <span className="text-[11px] font-medium text-[#5b6784]">{hint}</span>}
    </label>
  );
}

function SelectField({
  icon: Icon,
  label,
  req = true,
  children,
  className = "",
  ...props
}: { icon: LucideIcon; label: string; req?: boolean; children: React.ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={clsx("flex flex-col gap-1 min-w-0", className)}>
      <Label text={label} req={req} />
      <span className="relative">
        <Icon size={17} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#1f5fc9] pointer-events-none" />
        <select {...props} required={req} className={clsx(boxCls, "appearance-none pr-7")}>
          {children}
        </select>
        <ChevronDown size={16} className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5b6784] pointer-events-none" />
      </span>
    </label>
  );
}

/** Replace the selected file of an <input type=file> (used after client-side compression). */
function setInputFile(input: HTMLInputElement, file: File) {
  try {
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    return true;
  } catch {
    return false;
  }
}

function UploadBox({ name, label, hint, accept, allowPdf = false }: { name: string; label: string; hint: string; accept: string; allowPdf?: boolean }) {
  const [picked, setPicked] = useState<{ preview: string | null; fileName: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement | null>(null);
  const maxMb = jobUploadMaxMb();

  useEffect(() => {
    const url = picked?.preview;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [picked]);

  const clear = () => {
    setPicked(null);
    if (ref.current) ref.current.value = "";
  };

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    let file = input.files?.[0];
    if (!file) return setPicked(null);

    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const isImage = file.type.startsWith("image/");
    if (!isImage && !(allowPdf && isPdf)) {
      toast.error(allowPdf ? "শুধু PDF অথবা ছবি (JPG, PNG, WebP) দিন।" : "শুধু ছবি (JPG, PNG, WebP) দিন।");
      return clear();
    }

    // Phone-camera photos are usually several MB: shrink them in the browser
    // first so they fit the limit instead of being rejected.
    if (isImage) {
      setBusy(true);
      try {
        const small = await compressImage(file, allowPdf ? { maxEdge: 2000, quality: 0.85 } : { maxEdge: 1200, quality: 0.82 });
        if (small !== file && setInputFile(input, small)) file = small;
      } finally {
        setBusy(false);
      }
    }

    if (file.size > maxMb * 1024 * 1024) {
      toast.error(`ফাইল ${maxMb} MB-এর বেশি হতে পারবে না!`);
      return clear();
    }
    setPicked({ preview: isImage ? URL.createObjectURL(file) : null, fileName: file.name });
  };

  return (
    <div className="flex flex-col gap-1 min-w-0">
      <Label text={label} req={false} />
      <div
        className={clsx(
          "relative h-[124px] rounded-md border border-dashed overflow-hidden",
          picked ? "border-[#1f7cf0] bg-white" : "border-[#b9cdee] bg-[#f7faff]",
        )}
      >
        {picked ? (
          <>
            {picked.preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={picked.preview} alt={label} className="absolute inset-0 size-full object-cover object-top" />
            ) : (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-2 text-center">
                <FileText size={28} className="text-[#d0342c]" />
                <span className="text-[11.5px] font-bold text-[#16213a] leading-tight break-all line-clamp-2">{picked.fileName}</span>
              </span>
            )}
            <span className="absolute inset-x-0 bottom-0 bg-black/55 text-white text-[10.5px] font-bold text-center py-0.5 truncate px-1">
              বদলাতে চাপ দিন
            </span>
            <button
              type="button"
              aria-label="ফাইল বাদ দিন"
              onClick={clear}
              className="absolute top-1 right-1 z-20 size-7 rounded-md bg-black/60 text-white flex items-center justify-center"
            >
              <X size={15} />
            </button>
          </>
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 px-1.5 text-center">
            {busy ? <Loader2 size={22} className="text-[#1f5fc9] animate-spin" /> : <UploadCloud size={24} className="text-[#1f5fc9]" />}
            <span className="text-[12px] font-bold text-[#16213a] leading-tight">{busy ? "প্রস্তুত হচ্ছে…" : "ফাইল দিতে এখানে চাপ দিন"}</span>
            <span className="text-[10.5px] font-medium text-[#5b6784] leading-tight">
              {hint} · সর্বোচ্চ {maxMb}MB
            </span>
          </span>
        )}
        <input
          ref={ref}
          type="file"
          name={name}
          accept={accept}
          onChange={onChange}
          className="absolute inset-0 z-10 opacity-0 cursor-pointer"
        />
      </div>
    </div>
  );
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const normalizePhone = (v: string) => {
  let p = v.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d))).replace(/[^\d]/g, "");
  if (p.startsWith("880")) p = p.slice(2);
  return p;
};

export default function JobApplicationForm({
  pageSlug,
  posts,
  initialPost,
  onSubmitted,
}: {
  pageSlug: string;
  /** Post names from the circular page; empty = free-text only. */
  posts: string[];
  /** ?post= value (may or may not be one of `posts`). */
  initialPost: string;
  onSubmitted: (applicationNo: string) => void;
}) {
  const matched = posts.find((p) => p.toLowerCase() === initialPost.toLowerCase());
  const hasList = posts.length > 0;
  const [postChoice, setPostChoice] = useState(matched ?? (initialPost && hasList ? OTHER_POST_VALUE : ""));
  const [customPost, setCustomPost] = useState(matched ? "" : initialPost);
  const [submitting, setSubmitting] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const lockUntil = useRef(0);
  const districts = Object.keys(geoData);
  const today = new Date().toISOString().slice(0, 10);

  const useCustomPost = !hasList || postChoice === OTHER_POST_VALUE;

  useEffect(() => {
    const onScroll = () => {
      if (Date.now() < lockUntil.current) return;
      let current = 0;
      sectionIds.forEach((id, i) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 150) current = i;
      });
      setActiveStep(current);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const goToStep = (i: number) => {
    setActiveStep(i);
    lockUntil.current = Date.now() + 1200;
    document.getElementById(sectionIds[i])?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const form = e.currentTarget;
    const fd = new FormData(form);

    const post = (useCustomPost ? customPost : postChoice).trim();
    if (post.length < 2) {
      toast.error("কোন পদে আবেদন করছেন তা লিখুন");
      goToStep(0);
      return;
    }
    fd.set("post", post);

    const phone = normalizePhone(String(fd.get("phone") || ""));
    if (!/^01[3-9]\d{8}$/.test(phone)) {
      toast.error("সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)");
      form.querySelector<HTMLInputElement>('input[name="phone"]')?.focus();
      return;
    }
    fd.set("phone", phone);

    // Empty file inputs are still sent as 0-byte entries; drop them.
    for (const key of ["photo", "cv"]) {
      const f = fd.get(key);
      if (!(f instanceof File) || f.size === 0) fd.delete(key);
    }

    setSubmitting(true);
    try {
      const res = await createJobApplication(undefined, fd);
      if (res?.success) onSubmitted(res.applicationNo);
      else toast.error(res?.message || "আবেদন জমা দেওয়া যায়নি। আবার চেষ্টা করুন।");
    } catch {
      // Network drop, or the request was too large for the server.
      toast.error("আবেদন জমা দেওয়া যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন; ফাইল বড় হলে ছোট ফাইল দিন।");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-2.5">
      {/* Steps (sticky, clickable) */}
      <nav aria-label="ফর্মের ধাপ" className="sticky top-0 z-30 -mx-2 px-2 py-1.5 bg-[#eef3fb]/95 backdrop-blur-sm">
        <div className="rounded-md bg-white border border-[#dfe6f2] px-1.5 py-2 flex items-start shadow-[0_2px_8px_rgba(11,61,145,0.05)]">
          {steps.map((st, i) => {
            const active = i === activeStep;
            const done = i < activeStep;
            return (
              <div key={st} className="flex items-start flex-1 last:flex-none">
                <button type="button" onClick={() => goToStep(i)} className="flex flex-col items-center gap-1 w-[54px]">
                  <span
                    className={clsx(
                      "size-8 rounded-full text-[12px] font-extrabold flex items-center justify-center border-2 transition-all",
                      active
                        ? "bg-[#1f7cf0] border-[#1f7cf0] text-white shadow-[0_0_0_4px_#dbeafe]"
                        : done
                          ? "bg-[#0b3d91] border-[#0b3d91] text-white"
                          : "bg-white border-[#d7deea] text-[#5b6784]",
                    )}
                  >
                    {done ? <Check size={15} strokeWidth={3} /> : i + 1}
                  </span>
                  <span className={clsx("text-[10px] font-bold text-center leading-tight", active ? "text-[#1f7cf0]" : "text-[#3d4a63]")}>{st}</span>
                </button>
                {i < steps.length - 1 && <span className={clsx("flex-1 h-0.5 mt-4 -mx-2", done ? "bg-[#0b3d91]" : "bg-[#e3e8f1]")} />}
              </div>
            );
          })}
        </div>
      </nav>

      <form onSubmit={onSubmit} className="flex flex-col gap-2.5">
        <input type="hidden" name="pageSlug" value={pageSlug} />
        {/* Honeypot: hidden from people, tempting for bots. Must stay empty. */}
        <div aria-hidden="true" className="absolute -left-[9999px] top-auto size-px overflow-hidden">
          <label>
            Fax
            <input type="text" name="fax_number" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>

        <SectionCard id={sectionIds[0]} n={1} title="যে পদে আবেদন করছেন">
          {hasList && (
            <SelectField icon={Briefcase} label="পদের নাম" value={postChoice} onChange={(e) => setPostChoice(e.target.value)}>
              <option value="">পদ নির্বাচন করুন</option>
              {posts.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
              <option value={OTHER_POST_VALUE}>অন্যান্য (নিজে লিখুন)</option>
            </SelectField>
          )}
          {useCustomPost && (
            <Field
              icon={PencilLine}
              label={hasList ? "পদের নাম লিখুন" : "যে পদে আবেদন করতে চান"}
              value={customPost}
              onChange={(e) => setCustomPost(e.target.value)}
              maxLength={150}
              placeholder="যেমন: সেলস এক্সিকিউটিভ"
            />
          )}
        </SectionCard>

        <SectionCard id={sectionIds[1]} n={2} title="ব্যক্তিগত তথ্য">
          <Field icon={User} label="নাম" name="name" maxLength={120} autoComplete="name" placeholder="আপনার পূর্ণ নাম" />
          <Field
            icon={Phone}
            label="মোবাইল নম্বর"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            maxLength={17}
            placeholder="01XXXXXXXXX"
            hint="১১ সংখ্যার সচল নম্বর দিন — এই নম্বরেই আপনাকে ফোন করা হবে।"
          />
          <Field icon={Mail} label="ইমেইল" name="email" type="email" inputMode="email" autoComplete="email" maxLength={160} req={false} placeholder="name@example.com" />
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 min-[380px]:gap-2">
            <Field icon={CalendarDays} label="জন্ম তারিখ" name="dateOfBirth" type="date" min="1930-01-01" max={today} req={false} />
            <SelectField icon={Users} label="লিঙ্গ" name="gender" defaultValue="" req={false}>
              <option value="">নির্বাচন করুন</option>
              <option value="male">পুরুষ</option>
              <option value="female">মহিলা</option>
              <option value="other">অন্যান্য</option>
            </SelectField>
          </div>
        </SectionCard>

        <SectionCard id={sectionIds[2]} n={3} title="ঠিকানা">
          <SelectField icon={MapIcon} label="জেলা" name="district" defaultValue="">
            <option value="">জেলা নির্বাচন করুন</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </SelectField>
          <label className="flex flex-col gap-1 min-w-0">
            <Label text="বর্তমান ঠিকানা" />
            <textarea
              name="address"
              required
              minLength={5}
              maxLength={500}
              rows={2}
              placeholder="গ্রাম/মহল্লা, রোড, থানা/উপজেলা"
              className="w-full rounded-md border border-[#d9e2f0] bg-white px-2.5 py-2 text-[14.5px] font-semibold text-[#16213a] placeholder:font-medium placeholder:text-[#9aa4b8] outline-none focus:border-[#1f7cf0] focus:ring-1 focus:ring-[#1f7cf0] resize-y min-h-[64px]"
            />
          </label>
        </SectionCard>

        <SectionCard id={sectionIds[3]} n={4} title="যোগ্যতা ও অভিজ্ঞতা">
          <SelectField icon={GraduationCap} label="শিক্ষাগত যোগ্যতা" name="education" defaultValue="">
            <option value="">নির্বাচন করুন</option>
            {EDUCATION_OPTIONS.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 min-[380px]:gap-2">
            <Field icon={Clock} label="অভিজ্ঞতা (বছর)" name="experienceYears" type="number" inputMode="numeric" min={0} max={60} step={1} req={false} placeholder="যেমন: 2" />
            <Field icon={Briefcase} label="বর্তমান পেশা" name="currentJob" maxLength={150} req={false} placeholder="যেমন: ছাত্র / চাকরি" />
          </div>
          <label className="flex flex-col gap-1 min-w-0">
            <Label text="অভিজ্ঞতার বিবরণ" req={false} />
            <textarea
              name="experienceDetails"
              maxLength={2000}
              rows={3}
              placeholder="আগে কোথায়, কী কাজ করেছেন — সংক্ষেপে লিখুন"
              className="w-full rounded-md border border-[#d9e2f0] bg-white px-2.5 py-2 text-[14.5px] font-semibold text-[#16213a] placeholder:font-medium placeholder:text-[#9aa4b8] outline-none focus:border-[#1f7cf0] focus:ring-1 focus:ring-[#1f7cf0] resize-y min-h-[84px]"
            />
          </label>
          <Field icon={Banknote} label="প্রত্যাশিত বেতন" name="expectedSalary" maxLength={60} req={false} placeholder="যেমন: ১৫,০০০ টাকা / আলোচনা সাপেক্ষ" />
        </SectionCard>

        <SectionCard id={sectionIds[4]} n={5} title="ছবি ও ডকুমেন্ট">
          <div className="grid grid-cols-2 gap-2">
            <UploadBox name="photo" label="আপনার ছবি" hint="JPG, PNG, WebP" accept="image/png, image/jpeg, image/webp" />
            <UploadBox name="cv" label="জীবনবৃত্তান্ত (CV)" hint="PDF বা ছবি" accept="application/pdf, image/png, image/jpeg, image/webp" allowPdf />
          </div>
          <p className="text-[11.5px] font-medium text-[#5b6784] leading-relaxed">ছবি ও CV না দিলেও আবেদন করা যাবে, তবে দিলে বাছাইয়ে সুবিধা হয়।</p>
        </SectionCard>

        <label className="rounded-md bg-white border border-[#dfe6f2] p-3 flex items-start gap-3 cursor-pointer select-none">
          <input value="true" type="checkbox" name="declaration" required className="size-5 mt-0.5 accent-[#0b3d91] shrink-0" />
          <span className="text-[13px] leading-relaxed font-medium text-[#3d4a63]">
            আমি ঘোষণা করছি যে, এই ফর্মে দেওয়া সব তথ্য সঠিক ও সত্য। কোনো তথ্য ভুল বা মিথ্যা প্রমাণিত হলে কর্তৃপক্ষ আমার আবেদন বাতিল করতে
            পারবে।
          </span>
        </label>

        <button
          type="submit"
          disabled={submitting}
          className="h-12 rounded-md bg-[linear-gradient(90deg,#0b3d91,#1f7cf0)] text-white text-[15px] font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(31,124,240,0.35)] disabled:opacity-60 active:scale-[0.98] transition-all"
        >
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              জমা হচ্ছে…
            </>
          ) : (
            <>
              <Send size={18} />
              আবেদন জমা দিন
            </>
          )}
        </button>
      </form>
    </div>
  );
}
