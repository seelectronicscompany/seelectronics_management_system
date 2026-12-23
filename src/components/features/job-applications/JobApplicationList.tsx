"use client";

import {
  deleteJobApplication,
  updateJobApplication,
  type JobApplicationItem,
} from "@/actions/jobApplicationActions";
import {
  GENDER_LABELS,
  JOB_NOTE_STATUSES,
  JOB_PIPELINE,
  JOB_SIDE_STATUSES,
  JOB_STATUSES,
  JOB_STATUS_LABELS,
  JOB_TRACK_URL,
  REJECT_REASON_MAX,
  type JobApplicationStatus,
} from "@/lib/job-applications/constants";
import {
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  MessageCircle,
  Phone,
  Save,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "react-toastify";

const STATUS_STYLE: Record<JobApplicationStatus, string> = {
  pending: "bg-blue-100 text-blue-700",
  processing: "bg-amber-100 text-amber-800",
  address_check: "bg-cyan-100 text-cyan-800",
  nid_check: "bg-indigo-100 text-indigo-700",
  interview: "bg-violet-100 text-violet-700",
  hired: "bg-emerald-100 text-emerald-700",
  waiting_list: "bg-amber-100 text-amber-800",
  nid_failed: "bg-rose-100 text-rose-700",
  address_failed: "bg-rose-100 text-rose-700",
  rejected: "bg-red-100 text-red-700",
};

const fmtDate = (d: Date | string) =>
  new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const inputCls =
  "h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm font-semibold outline-none focus:border-[#1b5fd0]";

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-bold text-[#5b6784]">{label}</dt>
      <dd className="whitespace-pre-wrap break-words text-sm font-semibold text-[#16213a]">{value || "—"}</dd>
    </div>
  );
}

/** Compact horizontal pipeline (done / current / upcoming), or a red banner when rejected. */
function StatusTracker({ status, rejectReason }: { status: JobApplicationStatus; rejectReason: string | null }) {
  if (status === "rejected" || JOB_SIDE_STATUSES[status]) {
    const cfg = JOB_NOTE_STATUSES[status];
    return (
      <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2">
        <p className="text-sm font-bold text-red-700">{JOB_STATUS_LABELS[status]}</p>
        {(rejectReason || status === "rejected") && (
          <p className="whitespace-pre-wrap break-words text-xs font-semibold text-red-700">
            {cfg?.shown ?? "নোট"}: {rejectReason || "কারণ লেখা হয়নি"}
          </p>
        )}
      </div>
    );
  }
  const current = Math.max(0, (JOB_PIPELINE as readonly string[]).indexOf(status));
  const finished = status === "hired";
  return (
    <ol className="flex items-start overflow-x-auto rounded-md border border-[#dfe6f2] bg-white px-2 py-2.5">
      {JOB_PIPELINE.map((step, i) => {
        const done = i < current || (i === current && finished);
        const isCurrent = i === current && !finished;
        return (
          <li key={step} className="flex min-w-[76px] flex-1 flex-col items-center gap-1" aria-current={i === current ? "step" : undefined}>
            <div className="flex w-full items-center">
              <span className={`h-0.5 flex-1 ${i === 0 ? "bg-transparent" : i <= current ? "bg-emerald-500" : "bg-[#dfe6f2]"}`} />
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  done
                    ? "bg-emerald-500 text-white"
                    : isCurrent
                      ? "bg-[#0b3d91] text-white ring-4 ring-[#0b3d91]/15"
                      : "border border-[#cdd8ec] bg-[#f7f9fd] text-[#9aa6bf]"
                }`}
              >
                {done ? <Check size={13} strokeWidth={3.5} /> : i + 1}
              </span>
              <span
                className={`h-0.5 flex-1 ${
                  i === JOB_PIPELINE.length - 1 ? "bg-transparent" : i < current ? "bg-emerald-500" : "bg-[#dfe6f2]"
                }`}
              />
            </div>
            <span
              className={`px-0.5 text-center text-[11px] leading-tight ${
                isCurrent ? "font-bold text-[#0b3d91]" : done ? "font-bold text-emerald-700" : "font-semibold text-[#9aa6bf]"
              }`}
            >
              {JOB_STATUS_LABELS[step]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function JobApplicationList({
  initialItems,
  loadError,
  formUrl,
}: {
  initialItems: JobApplicationItem[];
  loadError: string | null;
  /** Public form address, e.g. https://admin.seelectronicsbd.com/job-apply */
  formUrl: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  /** The application whose "rejected" choice is waiting for a reason (not saved yet). */
  const [rejecting, setRejecting] = useState<{ id: string; reason: string; status: JobApplicationStatus } | null>(null);
  const [status, setStatus] = useState<JobApplicationStatus | "">("");
  const [post, setPost] = useState("");
  const [q, setQ] = useState("");

  const counts = useMemo(() => {
    const c = Object.fromEntries(JOB_STATUSES.map((s) => [s, 0])) as Record<JobApplicationStatus, number>;
    for (const it of items) c[it.status]++;
    return c;
  }, [items]);

  const posts = useMemo(() => Array.from(new Set(items.map((i) => i.post))).sort((a, b) => a.localeCompare(b, "bn")), [items]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter(
      (i) =>
        (!status || i.status === status) &&
        (!post || i.post === post) &&
        (!needle ||
          i.name.toLowerCase().includes(needle) ||
          i.phone.includes(needle) ||
          i.applicationNo.toLowerCase().includes(needle)),
    );
  }, [items, status, post, q]);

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

  const saveStatus = (it: JobApplicationItem, next: string, rejectReason?: string) =>
    run(it.id, async () => {
      const res = await updateJobApplication(it.id, { status: next, rejectReason });
      if (res.success) {
        const d = res.data;
        setItems((l) =>
          l.map((x) =>
            x.id === it.id
              ? { ...x, status: d.status, rejectReason: d.rejectReason, statusUpdatedAt: d.statusUpdatedAt, updatedAt: d.updatedAt }
              : x,
          ),
        );
        setRejecting((r) => (r?.id === it.id ? null : r));
        toast.success(res.message);
      } else toast.error(res.message);
    });

  /** Statuses with an applicant-visible note are not saved straight away: the note box opens first. */
  const changeStatus = (it: JobApplicationItem, next: string) => {
    if (JOB_NOTE_STATUSES[next as JobApplicationStatus]) {
      setRejecting({ id: it.id, reason: next === it.status ? (it.rejectReason ?? "") : "", status: next as JobApplicationStatus });
      return;
    }
    setRejecting((r) => (r?.id === it.id ? null : r));
    if (next !== it.status) return saveStatus(it, next);
  };

  const confirmReject = (it: JobApplicationItem) => {
    if (rejecting?.id !== it.id) return;
    const reason = rejecting.reason.trim();
    if (!reason && JOB_NOTE_STATUSES[rejecting.status]?.required) {
      toast.error("বাতিলের কারণ লিখুন");
      return;
    }
    return saveStatus(it, rejecting.status, reason);
  };

  const saveNote = (it: JobApplicationItem) =>
    run(it.id, async () => {
      const res = await updateJobApplication(it.id, { adminNote: notes[it.id] ?? it.adminNote ?? "" });
      if (res.success) {
        setItems((l) => l.map((x) => (x.id === it.id ? { ...x, adminNote: res.data.adminNote, updatedAt: res.data.updatedAt } : x)));
        setNotes(({ [it.id]: _saved, ...rest }) => rest);
        toast.success(res.message);
      } else toast.error(res.message);
    });

  const remove = (it: JobApplicationItem) => {
    if (!confirm(`${it.name} (${it.applicationNo}) — এই আবেদনটি ছবি ও CV সহ স্থায়ীভাবে মুছে ফেলা হবে। এটি আর ফেরত আনা যাবে না। নিশ্চিত?`)) return;
    return run(it.id, async () => {
      const res = await deleteJobApplication(it.id);
      if (res.success) {
        setItems((l) => l.filter((x) => x.id !== it.id));
        toast.success(res.message);
      } else toast.error(res.message);
    });
  };

  const copyTrackLink = () =>
    navigator.clipboard?.writeText(JOB_TRACK_URL).then(
      () => toast.success("ট্র্যাকিং লিংক কপি হয়েছে"),
      () => toast.error("কপি করা যায়নি"),
    );

  const copyFormLink = () =>
    navigator.clipboard?.writeText(formUrl).then(
      () => toast.success("ফর্মের লিংক কপি হয়েছে"),
      () => toast.error("কপি করা যায়নি"),
    );

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto">
      <div className="flex flex-col justify-between gap-3 border-b pb-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="inline-flex items-center gap-2 text-xl font-bold">
            <Briefcase size={22} className="text-[#0b3d91]" /> চাকরির আবেদন
          </h2>
          <p className="mt-0.5 text-xs text-[#5b6784]">
            মোট {items.length}টি আবেদন · পেন্ডিং {counts.pending}টি — অনলাইন আবেদন ফর্ম থেকে জমা পড়া আবেদন
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyFormLink}
            className="h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm font-bold inline-flex items-center gap-1.5"
          >
            <Copy size={15} /> ফর্মের লিংক কপি
          </button>
          <button
            type="button"
            onClick={copyTrackLink}
            title={JOB_TRACK_URL}
            className="h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm font-bold inline-flex items-center gap-1.5"
          >
            <Copy size={15} /> ট্র্যাকিং লিংক কপি
          </button>
          <a
            href="/job-apply"
            target="_blank"
            rel="noreferrer"
            className="h-10 rounded-md bg-[#0b3d91] px-4 text-sm font-bold text-white inline-flex items-center gap-1.5 hover:bg-[#1b5fd0]"
          >
            <ExternalLink size={15} /> ফর্ম দেখুন
          </a>
        </div>
      </div>

      {loadError && <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}

      {/* Status counts (also the status filter) */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStatus("")}
          className={`h-9 rounded-md border px-3 text-xs font-bold ${
            status === "" ? "border-[#0b3d91] bg-[#0b3d91] text-white" : "border-[#cdd8ec] bg-white text-[#16213a]"
          }`}
        >
          সব ({items.length})
        </button>
        {JOB_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(status === s ? "" : s)}
            className={`h-9 rounded-md border px-3 text-xs font-bold ${
              status === s ? "border-[#0b3d91] bg-[#0b3d91] text-white" : "border-[#cdd8ec] bg-white text-[#16213a]"
            }`}
          >
            {JOB_STATUS_LABELS[s]} ({counts[s]})
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5b6784]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="নাম, মোবাইল বা আবেদন নং দিয়ে খুঁজুন"
            className={`${inputCls} w-full pl-9`}
          />
        </label>
        <select value={post} onChange={(e) => setPost(e.target.value)} className={`${inputCls} sm:w-64`} aria-label="পদ অনুযায়ী ফিল্টার">
          <option value="">সব পদ</option>
          {posts.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {visible.length === 0 && !loadError ? (
        <div className="rounded-md border border-dashed border-[#cdd8ec] bg-[#f7f9fd] p-8 text-center">
          <p className="text-sm font-semibold text-[#3d4f72]">
            {items.length === 0 ? "এখনো কোনো আবেদন জমা পড়েনি।" : "এই ফিল্টারে কোনো আবেদন পাওয়া যায়নি।"}
          </p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {visible.map((it) => {
            const busy = busyId === it.id;
            const open = openId === it.id;
            const note = notes[it.id] ?? it.adminNote ?? "";
            const noteDirty = note.trim() !== (it.adminNote ?? "");
            const rejectDraft = rejecting?.id === it.id ? rejecting : null;
            return (
              <li key={it.id} className="rounded-md border border-[#dfe6f2] bg-white">
                <div className="flex flex-col gap-3 p-3 md:flex-row md:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#dfe6f2] bg-[#eef3fb]">
                      {it.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={it.photoUrl} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                      ) : (
                        <UserRound size={24} className="text-[#9aa6bf]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-[15px] font-bold">{it.name}</span>
                        <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${STATUS_STYLE[it.status]}`}>
                          {JOB_STATUS_LABELS[it.status]}
                        </span>
                      </div>
                      <p className="truncate text-xs font-bold text-[#0b3d91]">
                        {it.post} <span className="font-semibold text-[#5b6784]" dir="ltr">· {it.applicationNo}</span>
                      </p>
                      <p className="text-xs text-[#3d4f72]">
                        {it.district} · {it.education}
                        {it.experienceYears !== null ? ` · অভিজ্ঞতা ${it.experienceYears} বছর` : ""} · {fmtDate(it.createdAt)}
                      </p>
                      {JOB_NOTE_STATUSES[it.status] && it.rejectReason && (
                        <p className="line-clamp-2 break-words text-xs font-semibold text-red-700">
                          {JOB_NOTE_STATUSES[it.status]?.shown}: {it.rejectReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`tel:${it.phone}`}
                      className="h-9 rounded-md border border-[#cdd8ec] bg-white px-3 text-xs font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
                    >
                      <Phone size={14} /> {it.phone}
                    </a>
                    <a
                      href={`https://wa.me/88${it.phone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="h-9 rounded-md border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 inline-flex items-center gap-1.5"
                    >
                      <MessageCircle size={14} /> WhatsApp
                    </a>
                    <select
                      value={rejectDraft ? rejectDraft.status : it.status}
                      disabled={busy}
                      onChange={(e) => changeStatus(it, e.target.value)}
                      aria-label="স্ট্যাটাস"
                      className="h-9 rounded-md border border-[#cdd8ec] bg-white px-2 text-xs font-bold disabled:opacity-60"
                    >
                      {JOB_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {JOB_STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setOpenId(open ? null : it.id)}
                      aria-expanded={open}
                      className="h-9 rounded-md border border-[#cdd8ec] bg-[#eef3fb] px-3 text-xs font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
                    >
                      {busy ? <Loader2 className="size-3.5 animate-spin" /> : open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      {open ? "বন্ধ করুন" : "বিস্তারিত"}
                    </button>
                  </div>
                </div>

                {rejectDraft && (
                  <div className="flex flex-col gap-2 border-t border-red-100 bg-red-50/60 p-3">
                    <label htmlFor={`reject-${it.id}`} className="text-[11px] font-bold text-red-700">
                      {JOB_NOTE_STATUSES[rejectDraft.status]?.label} (আবেদনকারী দেখবেন)
                    </label>
                    <textarea
                      id={`reject-${it.id}`}
                      value={rejectDraft.reason}
                      onChange={(e) => setRejecting({ id: it.id, reason: e.target.value, status: rejectDraft.status })}
                      maxLength={REJECT_REASON_MAX}
                      rows={2}
                      autoFocus
                      placeholder={JOB_NOTE_STATUSES[rejectDraft.status]?.placeholder}
                      className="w-full rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-red-400"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy || (!!JOB_NOTE_STATUSES[rejectDraft.status]?.required && !rejectDraft.reason.trim())}
                        onClick={() => confirmReject(it)}
                        className="h-9 rounded-md bg-red-600 px-3 text-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {busy && <Loader2 className="size-3.5 animate-spin" />} {JOB_STATUS_LABELS[rejectDraft.status]} — নিশ্চিত করুন
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRejecting(null)}
                        className="h-9 rounded-md border border-[#cdd8ec] bg-white px-3 text-xs font-bold text-[#16213a] disabled:opacity-60"
                      >
                        ফিরে যান
                      </button>
                      <span className="text-[11px] font-semibold text-[#5b6784]">
                        নিশ্চিত করলে আবেদনকারীর কাছে এই লেখাসহ একটি SMS যাবে।
                      </span>
                    </div>
                  </div>
                )}

                {open && (
                  <div className="flex flex-col gap-4 border-t border-[#eef1f6] bg-[#fafcff] p-3">
                    <StatusTracker status={it.status} rejectReason={it.rejectReason} />
                    <div className="flex flex-col gap-4 sm:flex-row">
                      {it.photoUrl && (
                        <a href={it.photoUrl} target="_blank" rel="noreferrer" className="shrink-0 self-start" title="ছবি বড় করে দেখুন">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={it.photoUrl} alt={it.name} className="h-40 w-32 rounded-md border border-[#dfe6f2] object-cover object-top" />
                        </a>
                      )}
                      <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-3">
                        <Detail label="আবেদন নং" value={it.applicationNo} />
                        <Detail label="পদ" value={it.post} />
                        <Detail label="আবেদনের সময়" value={fmtDate(it.createdAt)} />
                        <Detail label="নাম" value={it.name} />
                        <Detail label="মোবাইল" value={it.phone} />
                        <Detail label="ইমেইল" value={it.email ? <a href={`mailto:${it.email}`} className="text-[#0b3d91] underline">{it.email}</a> : ""} />
                        <Detail label="জন্ম তারিখ" value={it.dateOfBirth} />
                        <Detail label="লিঙ্গ" value={it.gender ? GENDER_LABELS[it.gender] ?? it.gender : ""} />
                        <Detail label="জেলা" value={it.district} />
                        <Detail label="শিক্ষাগত যোগ্যতা" value={it.education} />
                        <Detail label="অভিজ্ঞতা" value={it.experienceYears !== null ? `${it.experienceYears} বছর` : ""} />
                        <Detail label="বর্তমান পেশা" value={it.currentJob} />
                        <Detail label="প্রত্যাশিত বেতন" value={it.expectedSalary} />
                        <Detail label="বিজ্ঞপ্তির পেজ" value={it.pageSlug} />
                        <Detail label="স্ট্যাটাস পরিবর্তনের সময়" value={it.statusUpdatedAt ? fmtDate(it.statusUpdatedAt) : ""} />
                        <div className="col-span-2 lg:col-span-3">
                          <Detail label="বর্তমান ঠিকানা" value={it.address} />
                        </div>
                        <div className="col-span-2 lg:col-span-3">
                          <Detail label="অভিজ্ঞতার বিবরণ" value={it.experienceDetails} />
                        </div>
                      </dl>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {it.cvKey ? (
                        it.cvUrl ? (
                          <a
                            href={it.cvUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="h-9 rounded-md border border-[#cdd8ec] bg-white px-3 text-xs font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
                          >
                            <FileText size={14} /> CV দেখুন ({it.cvIsPdf ? "PDF" : "ছবি"})
                          </a>
                        ) : (
                          <span className="text-xs font-semibold text-red-700">CV-এর লিংক তৈরি করা যায়নি — পেজটি রিফ্রেশ করুন।</span>
                        )
                      ) : (
                        <span className="text-xs font-semibold text-[#5b6784]">CV দেওয়া হয়নি</span>
                      )}
                      {!it.photoKey && <span className="text-xs font-semibold text-[#5b6784]">· ছবি দেওয়া হয়নি</span>}
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor={`note-${it.id}`} className="text-[11px] font-bold text-[#5b6784]">
                        অ্যাডমিন নোট (শুধু আপনারা দেখবেন)
                      </label>
                      <textarea
                        id={`note-${it.id}`}
                        value={note}
                        onChange={(e) => setNotes((n) => ({ ...n, [it.id]: e.target.value }))}
                        maxLength={2000}
                        rows={2}
                        placeholder="যেমন: ফোনে কথা হয়েছে, রবিবার ইন্টারভিউ"
                        className="w-full rounded-md border border-[#cdd8ec] bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-[#1b5fd0]"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={busy || !noteDirty}
                          onClick={() => saveNote(it)}
                          className="h-9 rounded-md bg-[#0b3d91] px-3 text-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Save size={14} />} নোট সেভ করুন
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => remove(it)}
                          className="h-9 rounded-md border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Trash2 size={14} /> আবেদন মুছুন
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
