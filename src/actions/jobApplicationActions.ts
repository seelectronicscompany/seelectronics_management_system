"use server";

import { db } from "@/db/drizzle";
import { jobApplications } from "@/db/schema";
import { sendSMS, verifySession } from "@/lib";
import {
  EDUCATION_OPTIONS,
  JOB_STATUSES,
  JOB_NOTE_STATUSES,
  JOB_STATUS_LABELS,
  JOB_STATUS_TITLES,
  JOB_TRACK_URL,
  LEGACY_JOB_STATUS_MAP,
  REJECT_REASON_MAX,
  jobUploadMaxMb,
  safeJobPageSlug,
  toJobStatus,
  type JobApplicationStatus,
} from "@/lib/job-applications/constants";
import { deleteObject, getObjectUrl, putObject } from "@/lib/s3";
import { compressImage } from "@/lib/sharp";
import { generateRandomId } from "@/utils";
import { and, desc, eq, gte, ilike, inArray, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Job applications ("চাকরির আবেদন").
//  - createJobApplication: PUBLIC (no login) — called by the /job-apply form.
//    Sends one "application received" SMS, capped per day.
//  - trackJobApplication: PUBLIC (no login) — called by the /job-track page.
//    Needs the application number AND the phone; returns the status only.
//  - everything else re-checks the admin session server-side.
// Files go to the private R2 bucket under media/job-applications/<applicationNo>/
// (photo -> sharp -> webp, CV -> PDF as-is or image -> webp). Only the object
// keys are stored; the admin list gets short-lived signed URLs.
// ---------------------------------------------------------------------------

const UNAUTHORIZED = { success: false as const, message: "Unauthorized" };
const KEY_PREFIX = "media/job-applications/";
const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000;
/** Hard cap of applications from one phone number per 24h (any post). */
const MAX_PER_PHONE_PER_DAY = 5;

const requireAdmin = async () => {
  const s = await verifySession(false, "admin");
  return s ? { userId: s.userId as string } : null;
};

const isUniqueViolation = (e: unknown) => {
  const err = e as { code?: string; cause?: { code?: string }; message?: string };
  return (
    err?.code === "23505" ||
    err?.cause?.code === "23505" ||
    /duplicate key|unique constraint/i.test(String(err?.message || ""))
  );
};

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
/** Bangla digits -> ASCII, so "০১৭…" typed on a Bangla keyboard still validates. */
const toAsciiDigits = (v: string) => v.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));

/** 01XXXXXXXXX from "+8801…", "8801…", "01… " with spaces/dashes. */
const normalizePhone = (v: string) => {
  let p = toAsciiDigits(v).replace(/[^\d]/g, "");
  if (p.startsWith("880")) p = p.slice(2);
  return p;
};

const trimmed = (max: number, tooLong: string) => z.string().trim().max(max, tooLong);
const optionalText = (max: number, tooLong: string) =>
  z
    .string()
    .trim()
    .max(max, tooLong)
    .optional()
    .transform((v) => (v ? v : null));

const ApplicationSchema = z.object({
  post: trimmed(150, "পদের নাম অনেক বড় হয়ে গেছে").min(2, "কোন পদে আবেদন করছেন তা লিখুন"),
  name: trimmed(120, "নাম অনেক বড় হয়ে গেছে").min(2, "আপনার নাম লিখুন"),
  phone: z
    .string()
    .transform(normalizePhone)
    .refine((v) => /^01[3-9]\d{8}$/.test(v), "সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)"),
  email: z
    .string()
    .trim()
    .max(160, "ইমেইল অনেক বড় হয়ে গেছে")
    .optional()
    .transform((v) => (v ? v.toLowerCase() : null))
    .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "ইমেইল ঠিকানাটি সঠিক নয়"),
  dateOfBirth: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => {
      if (v === null) return true;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
      const t = Date.parse(`${v}T00:00:00Z`);
      return Number.isFinite(t) && t < Date.now() && t > Date.UTC(1930, 0, 1);
    }, "জন্ম তারিখ সঠিক নয়"),
  gender: z
    .string()
    .optional()
    .transform((v) => (v === "male" || v === "female" || v === "other" ? v : null)),
  district: trimmed(80, "জেলার নাম সঠিক নয়").min(1, "জেলা নির্বাচন করুন"),
  address: trimmed(500, "ঠিকানা অনেক বড় হয়ে গেছে").min(5, "বর্তমান ঠিকানা লিখুন"),
  education: z.enum(EDUCATION_OPTIONS, { message: "শিক্ষাগত যোগ্যতা নির্বাচন করুন" }),
  experienceYears: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(toAsciiDigits(v)) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 60), "অভিজ্ঞতার বছর সঠিক নয় (০–৬০)"),
  experienceDetails: optionalText(2000, "অভিজ্ঞতার বিবরণ অনেক বড় হয়ে গেছে"),
  currentJob: optionalText(150, "বর্তমান পেশা অনেক বড় হয়ে গেছে"),
  expectedSalary: optionalText(60, "প্রত্যাশিত বেতন অনেক বড় হয়ে গেছে"),
  declaration: z.literal("true", { message: "ঘোষণায় টিক দিয়ে সম্মতি দিন" }),
});

export type JobApplicationFormState =
  | { success: true; message: string; applicationNo: string }
  | { success: false; message: string }
  | undefined;

type PreparedFile = { key: string; body: Buffer; contentType: string };

const asUpload = (v: FormDataEntryValue | null) => (v instanceof File && v.size > 0 ? v : null);

/** Photo: any raster image -> webp. Returns a Bangla error string on a bad file. */
async function preparePhoto(file: File, folder: string): Promise<PreparedFile | string> {
  try {
    const body = await compressImage(Buffer.from(await file.arrayBuffer()), "portrait");
    return { key: `${folder}/photo_${uuidv4()}.webp`, body, contentType: "image/webp" };
  } catch {
    return "ছবিটি পড়া যায়নি। JPG, PNG বা WebP ছবি দিন।";
  }
}

/** CV: a real PDF (checked by its magic bytes) is stored as-is; anything else must decode as an image. */
async function prepareCv(file: File, folder: string): Promise<PreparedFile | string> {
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") {
    return { key: `${folder}/cv_${uuidv4()}.pdf`, body: buf, contentType: "application/pdf" };
  }
  try {
    // "nid" preset = wide + high quality, so the text of a photographed CV stays readable.
    const body = await compressImage(buf, "nid");
    return { key: `${folder}/cv_${uuidv4()}.webp`, body, contentType: "image/webp" };
  } catch {
    return "CV ফাইলটি পড়া যায়নি। PDF অথবা ছবি (JPG, PNG, WebP) দিন।";
  }
}

const deleteKeys = (keys: (string | null | undefined)[]) =>
  Promise.all(
    keys
      .filter((k): k is string => typeof k === "string" && k.startsWith(KEY_PREFIX))
      .map((k) => deleteObject({ Key: k }).catch(() => {})),
  );

/** Daily ceiling of confirmation SMS, so a flood of fake applications cannot drain the SMS balance. */
const MAX_CONFIRMATION_SMS_PER_DAY = 200;

/** "Application received" SMS. Never fails the application: errors are logged and swallowed. */
async function sendConfirmationSms(phone: string, name: string, post: string, applicationNo: string, since: Date) {
  try {
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(jobApplications)
      .where(gte(jobApplications.createdAt, since));
    if (n > MAX_CONFIRMATION_SMS_PER_DAY) return;
    await sendSMS(
      phone,
      `প্রিয় ${name.slice(0, 40)}, এস ই ইলেকট্রনিকস-এ "${post.slice(0, 50)}" পদে আপনার আবেদন গ্রহণ করা হয়েছে। আবেদন নং ${applicationNo}। বাছাই হলে ফোনে জানানো হবে। আবেদনের জন্য কোনো টাকা লাগে না। আবেদনের অবস্থা দেখুন: ${JOB_TRACK_URL}`,
    );
  } catch (e) {
    console.error("job application confirmation SMS failed:", e);
  }
}

// ------------------------------- Public ------------------------------------

export async function createJobApplication(
  _prev: JobApplicationFormState,
  formData: FormData,
): Promise<JobApplicationFormState> {
  const uploaded: string[] = [];
  try {
    // Honeypot: a real visitor never sees or fills this field. Pretend it worked.
    if (String(formData.get("fax_number") || "").trim()) {
      return { success: true, message: "আপনার আবেদন গ্রহণ করা হয়েছে।", applicationNo: `JOB-${generateRandomId(6)}` };
    }

    const field = (k: string) => {
      const v = formData.get(k);
      return typeof v === "string" ? v : undefined;
    };
    const parsed = ApplicationSchema.safeParse({
      post: field("post") ?? "",
      name: field("name") ?? "",
      phone: field("phone") ?? "",
      email: field("email"),
      dateOfBirth: field("dateOfBirth"),
      gender: field("gender"),
      district: field("district") ?? "",
      address: field("address") ?? "",
      education: field("education") ?? "",
      experienceYears: field("experienceYears"),
      experienceDetails: field("experienceDetails"),
      currentJob: field("currentJob"),
      expectedSalary: field("expectedSalary"),
      declaration: field("declaration") ?? "",
    });
    if (!parsed.success) {
      return { success: false, message: parsed.error.issues[0]?.message || "অনুগ্রহ করে সকল প্রয়োজনীয় তথ্য সঠিকভাবে পূরণ করুন।" };
    }
    const { declaration: _declaration, ...data } = parsed.data;
    void _declaration;
    const pageSlug = safeJobPageSlug(field("pageSlug"));

    const photo = asUpload(formData.get("photo"));
    const cv = asUpload(formData.get("cv"));
    const maxMb = jobUploadMaxMb();
    const maxBytes = maxMb * 1024 * 1024;
    if (photo && photo.size > maxBytes) return { success: false, message: `ছবি ${maxMb} MB-এর বেশি হতে পারবে না।` };
    if (cv && cv.size > maxBytes) return { success: false, message: `CV ফাইল ${maxMb} MB-এর বেশি হতে পারবে না।` };

    // Duplicate / flood guard (same phone in the last 24h).
    const since = new Date(Date.now() - DUPLICATE_WINDOW_MS);
    const recent = await db
      .select({ post: jobApplications.post, applicationNo: jobApplications.applicationNo })
      .from(jobApplications)
      .where(and(eq(jobApplications.phone, data.phone), gte(jobApplications.createdAt, since)))
      .limit(MAX_PER_PHONE_PER_DAY + 1);
    const samePost = recent.find((r) => r.post.trim().toLowerCase() === data.post.toLowerCase());
    if (samePost) {
      return {
        success: false,
        message: `এই মোবাইল নম্বর দিয়ে “${data.post}” পদে ইতিমধ্যে আবেদন করা হয়েছে (আবেদন নং ${samePost.applicationNo})। একই পদে বারবার আবেদন করার প্রয়োজন নেই।`,
      };
    }
    if (recent.length >= MAX_PER_PHONE_PER_DAY) {
      return { success: false, message: "এই মোবাইল নম্বর দিয়ে আজ অনেকগুলো আবেদন করা হয়েছে। অনুগ্রহ করে আগামীকাল আবার চেষ্টা করুন।" };
    }

    // The application number is also the storage folder, so retry the whole
    // insert with a fresh number in the (very unlikely) case of a collision.
    for (let attempt = 0; attempt < 4; attempt++) {
      const applicationNo = `JOB-${generateRandomId(6)}`;
      const folder = `${KEY_PREFIX}${applicationNo}`;

      const photoFile = photo ? await preparePhoto(photo, folder) : null;
      if (typeof photoFile === "string") return { success: false, message: photoFile };
      const cvFile = cv ? await prepareCv(cv, folder) : null;
      if (typeof cvFile === "string") return { success: false, message: cvFile };

      for (const f of [photoFile, cvFile]) {
        if (!f) continue;
        await putObject({ Key: f.key, Body: f.body, ContentType: f.contentType });
        uploaded.push(f.key);
      }

      try {
        await db.insert(jobApplications).values({
          ...data,
          applicationNo,
          pageSlug,
          photoKey: photoFile?.key ?? null,
          cvKey: cvFile?.key ?? null,
        });
      } catch (e) {
        await deleteKeys(uploaded.splice(0));
        if (isUniqueViolation(e) && attempt < 3) continue;
        throw e;
      }

      await sendConfirmationSms(data.phone, data.name, data.post, applicationNo, since);

      revalidatePath("/job-applications");
      return {
        success: true,
        message: "আপনার আবেদন সফলভাবে গৃহীত হয়েছে।",
        applicationNo,
      };
    }
    return { success: false, message: "আবেদন জমা দেওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।" };
  } catch (error) {
    console.error("createJobApplication error:", error);
    await deleteKeys(uploaded);
    return { success: false, message: "আবেদন জমা দেওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।" };
  }
}

const TrackSchema = z.object({
  applicationNo: z
    .string()
    .transform((v) => toAsciiDigits(v).trim().toUpperCase())
    .refine((v) => v.length >= 3 && v.length <= 20, "সঠিক আবেদন নম্বর দিন (যেমন JOB-XXXXXX)"),
  phone: z
    .string()
    .max(40, "সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)")
    .transform(normalizePhone)
    .refine((v) => /^01\d{9}$/.test(v), "সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (01XXXXXXXXX)"),
});

export type JobTrackResult = {
  applicationNo: string;
  name: string;
  post: string;
  status: JobApplicationStatus;
  rejectReason: string | null;
  createdAt: Date;
  statusUpdatedAt: Date | null;
  /** Short-lived signed URL of the applicant's own photo (null = none). */
  photoUrl: string | null;
  /** The statuses set so far, oldest first; the last one is the current status. */
  steps: { status: JobApplicationStatus; at: string | null; note: string | null }[];
};

const TRACK_NOT_FOUND = { success: false as const, message: "আবেদন নম্বর বা মোবাইল নম্বর মিলছে না।" };

/**
 * PUBLIC: the applicant looks up their own application. Both the application
 * number and the phone must match the same row; only the status fields are
 * returned (never the address, files or the admin note).
 */
export async function trackJobApplication(applicationNo: string, phone: string) {
  try {
    const parsed = TrackSchema.safeParse({ applicationNo: String(applicationNo ?? ""), phone: String(phone ?? "") });
    if (!parsed.success) {
      return { success: false as const, message: parsed.error.issues[0]?.message || TRACK_NOT_FOUND.message };
    }
    const [row] = await db
      .select({
        applicationNo: jobApplications.applicationNo,
        name: jobApplications.name,
        post: jobApplications.post,
        status: jobApplications.status,
        rejectReason: jobApplications.rejectReason,
        createdAt: jobApplications.createdAt,
        statusUpdatedAt: jobApplications.statusUpdatedAt,
        photoKey: jobApplications.photoKey,
        statusHistory: jobApplications.statusHistory,
      })
      .from(jobApplications)
      .where(and(eq(jobApplications.applicationNo, parsed.data.applicationNo), eq(jobApplications.phone, parsed.data.phone)))
      .limit(1);
    if (!row) return TRACK_NOT_FOUND;

    const status = asStatus(row.status);
    const { photoKey, statusHistory, ...rest } = row;
    // The applicant's own photo (short-lived signed URL) — shown on their tracking card.
    const photoUrl = await signed(photoKey);
    const note = JOB_NOTE_STATUSES[status] ? row.rejectReason : null;
    // Only the steps the admin really set are listed: "submitted" first, then the history.
    const steps: JobTrackResult["steps"] = [{ status: "pending", at: new Date(row.createdAt).toISOString(), note: null }];
    for (const h of Array.isArray(statusHistory) ? statusHistory : []) {
      const s = asStatus(h?.status);
      if (s === "pending" && steps.length === 1) continue;
      steps.push({ status: s, at: typeof h?.at === "string" ? h.at : null, note: typeof h?.note === "string" && h.note ? h.note : null });
    }
    // Safety net: the list must always end on the current status.
    if (steps[steps.length - 1].status !== status) {
      steps.push({ status, at: row.statusUpdatedAt ? new Date(row.statusUpdatedAt).toISOString() : null, note });
    } else if (steps.length > 1) {
      steps[steps.length - 1].note = note;
    }
    const data: JobTrackResult = { ...rest, status, photoUrl, rejectReason: note, steps };
    return { success: true as const, data };
  } catch (error) {
    console.error("trackJobApplication error:", error);
    return { success: false as const, message: "এই মুহূর্তে অবস্থা দেখানো যাচ্ছে না। কিছুক্ষণ পর আবার চেষ্টা করুন।" };
  }
}

// ------------------------------- Admin -------------------------------------

type JobApplicationRow = typeof jobApplications.$inferSelect;
export type JobApplicationItem = Omit<JobApplicationRow, "status"> & {
  status: JobApplicationStatus;
  /** Short-lived signed URLs (private bucket). null = no file / could not sign. */
  photoUrl: string | null;
  cvUrl: string | null;
  cvIsPdf: boolean;
};

/** DB status string -> typed status (legacy: new -> pending, shortlisted -> processing, unknown -> pending). */
const asStatus = (v: unknown): JobApplicationStatus => toJobStatus(v);

/** A status plus the legacy DB values that mean the same thing (rows not yet migrated). */
const statusDbValues = (status: string) => [
  status,
  ...Object.keys(LEGACY_JOB_STATUS_MAP).filter((k) => LEGACY_JOB_STATUS_MAP[k] === status),
];

/**
 * Statuses the owner wants an SMS for. "pending" is the confirmation sent on
 * submit; processing, address check and waiting list stay silent (tracking page only).
 */
const JOB_SMS_STATUSES: ReadonlySet<JobApplicationStatus> = new Set<JobApplicationStatus>([
  "nid_check",
  "nid_failed",
  "address_failed",
  "interview",
  "hired",
  "rejected",
]);

/** Status-change SMS to the applicant. Never fails the update: errors are logged and swallowed. */
async function sendStatusSms(a: {
  phone: string;
  name: string;
  applicationNo: string;
  status: JobApplicationStatus;
  rejectReason: string | null;
}) {
  if (!JOB_SMS_STATUSES.has(a.status)) return;
  try {
    const name = a.name.slice(0, 40);
    const cfg = JOB_NOTE_STATUSES[a.status];
    const note = cfg && a.rejectReason ? ` ${cfg.shown}: ${a.rejectReason.slice(0, 160)}।` : "";
    const lead: Partial<Record<JobApplicationStatus, string>> = {
      interview: `অভিনন্দন ${name}! এস ই ইলেকট্রনিকস-এ আপনার আবেদন (${a.applicationNo}) সাক্ষাৎকারের জন্য নির্বাচিত হয়েছে।${note || " সময় ও স্থান জানাতে আমরা শীঘ্রই ফোন করব, ফোন খোলা রাখুন।"}`,
      hired: `আন্তরিক অভিনন্দন ${name}! এস ই ইলেকট্রনিকস-এ আপনাকে নিয়োগের জন্য চূড়ান্তভাবে নির্বাচিত করা হয়েছে (${a.applicationNo})।`,
      nid_failed: `প্রিয় ${name}, আপনার আবেদনের (${a.applicationNo}) এনআইডি তথ্যে অসামঞ্জস্য পাওয়া গেছে। সঠিক তথ্য ও এনআইডির স্পষ্ট কপি জমা দিন।${note}`,
      address_failed: `প্রিয় ${name}, আপনার আবেদনের (${a.applicationNo}) ঠিকানা যাচাই করা যায়নি। সঠিক ঠিকানা ও প্রমাণপত্র জমা দিন।${note}`,
    };
    await sendSMS(
      a.phone,
      `${
        lead[a.status] ??
        `প্রিয় ${name}, এস ই ইলেকট্রনিকস-এ আপনার আবেদন (${a.applicationNo}) এর বর্তমান অবস্থা: ${JOB_STATUS_TITLES[a.status]}।${note}`
      } বিস্তারিত: ${JOB_TRACK_URL}`,
    );
  } catch (e) {
    console.error("job application status SMS failed:", e);
  }
}

/**
 * Interview voice call to the applicant. MRAM plays a pre-recorded broadcast, so
 * this only runs once the recording's id is set in MRAM_VOICE_JOB_INTERVIEW_ID.
 * Never fails the update.
 */
async function sendInterviewVoiceCall(phone: string) {
  try {
    const id = Number(process.env.MRAM_VOICE_JOB_INTERVIEW_ID);
    if (!Number.isInteger(id) || id <= 0) return;
    const { sendVoiceCall } = await import("@/lib/mram");
    await sendVoiceCall(phone, id, "Job interview call");
  } catch (e) {
    console.error("job interview voice call failed:", e);
  }
}

const signed = (key: string | null) => (key ? getObjectUrl(key).catch(() => null) : Promise.resolve(null));

export async function getJobApplications(filters: { status?: string; post?: string; q?: string } = {}) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const status = (JOB_STATUSES as readonly string[]).includes(String(filters.status)) ? String(filters.status) : "";
    const post = String(filters.post || "").trim().slice(0, 150);
    const q = String(filters.q || "").trim().slice(0, 80);
    // Escape LIKE wildcards so a search for "50%" is literal.
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

    const rows = await db
      .select()
      .from(jobApplications)
      .where(
        and(
          status ? inArray(jobApplications.status, statusDbValues(status)) : undefined,
          post ? eq(jobApplications.post, post) : undefined,
          q
            ? or(
                ilike(jobApplications.name, like),
                ilike(jobApplications.phone, like),
                ilike(jobApplications.applicationNo, like),
              )
            : undefined,
        ),
      )
      .orderBy(desc(jobApplications.createdAt))
      .limit(1000);

    const data: JobApplicationItem[] = await Promise.all(
      rows.map(async (r) => {
        const [photoUrl, cvUrl] = await Promise.all([signed(r.photoKey), signed(r.cvKey)]);
        return { ...r, status: asStatus(r.status), photoUrl, cvUrl, cvIsPdf: !!r.cvKey && r.cvKey.endsWith(".pdf") };
      }),
    );
    return { success: true as const, data };
  } catch (error) {
    console.error("getJobApplications error:", error);
    return { success: false as const, message: "আবেদনের তালিকা লোড করা যায়নি" };
  }
}

export async function updateJobApplication(
  id: string,
  input: { status?: string; adminNote?: string; rejectReason?: string },
) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const [current] = await db
      .select({
        status: jobApplications.status,
        rejectReason: jobApplications.rejectReason,
        statusHistory: jobApplications.statusHistory,
        name: jobApplications.name,
        phone: jobApplications.phone,
        applicationNo: jobApplications.applicationNo,
      })
      .from(jobApplications)
      .where(eq(jobApplications.id, String(id)))
      .limit(1);
    if (!current) return { success: false as const, message: "আবেদনটি পাওয়া যায়নি" };
    const currentStatus = asStatus(current.status);

    const patch: Partial<typeof jobApplications.$inferInsert> = {};
    let statusChanged = false;

    /** The applicant-visible note of a status (reject reason is the only required one). */
    const readNote = (status: JobApplicationStatus) => {
      const cfg = JOB_NOTE_STATUSES[status];
      if (!cfg) return { note: null as string | null };
      const note = String(input.rejectReason ?? "").trim();
      if (!note && cfg.required) return { error: "বাতিল করতে হলে বাতিলের কারণ লিখতে হবে" };
      if (note.length > REJECT_REASON_MAX) return { error: "লেখাটি অনেক বড় হয়ে গেছে (সর্বোচ্চ ৫০০ অক্ষর)" };
      return { note: note || null };
    };

    if (input.status !== undefined) {
      if (!(JOB_STATUSES as readonly string[]).includes(input.status)) {
        return { success: false as const, message: "স্ট্যাটাসটি সঠিক নয়" };
      }
      const next = input.status as JobApplicationStatus;
      const r = readNote(next);
      if (r.error) return { success: false as const, message: r.error };
      patch.rejectReason = r.note ?? null;
      patch.status = next; // also rewrites a legacy value ("new" -> "pending")
      // Saving the same status again with a different note (e.g. the interview time) re-notifies.
      statusChanged = next !== currentStatus || (!!JOB_NOTE_STATUSES[next] && (r.note ?? null) !== (current.rejectReason ?? null));
      const history = Array.isArray(current.statusHistory) ? [...current.statusHistory] : [];
      if (next !== currentStatus) {
        patch.statusUpdatedAt = new Date();
        history.push({ status: next, at: new Date().toISOString(), note: r.note ?? null });
      } else if (history.length && history[history.length - 1].status === next) {
        history[history.length - 1] = { ...history[history.length - 1], note: r.note ?? null };
      }
      patch.statusHistory = history.slice(-40);
    } else if (input.rejectReason !== undefined) {
      // Editing the note of the current status (no SMS).
      if (!JOB_NOTE_STATUSES[currentStatus]) {
        return { success: false as const, message: "এই অবস্থায় আবেদনকারীর জন্য নোট লেখা যায় না" };
      }
      const r = readNote(currentStatus);
      if (r.error) return { success: false as const, message: r.error };
      patch.rejectReason = r.note ?? null;
      const history = Array.isArray(current.statusHistory) ? [...current.statusHistory] : [];
      if (history.length && history[history.length - 1].status === currentStatus) {
        history[history.length - 1] = { ...history[history.length - 1], note: r.note ?? null };
        patch.statusHistory = history;
      }
    }
    if (input.adminNote !== undefined) {
      const note = String(input.adminNote).trim();
      if (note.length > 2000) return { success: false as const, message: "নোট অনেক বড় হয়ে গেছে (সর্বোচ্চ ২০০০ অক্ষর)" };
      patch.adminNote = note || null;
    }
    if (Object.keys(patch).length === 0) return { success: false as const, message: "পরিবর্তন করার মতো কিছু নেই" };

    const [row] = await db
      .update(jobApplications)
      .set({ ...patch, updatedAt: sql`now()` })
      .where(eq(jobApplications.id, String(id)))
      .returning({
        id: jobApplications.id,
        status: jobApplications.status,
        adminNote: jobApplications.adminNote,
        rejectReason: jobApplications.rejectReason,
        statusUpdatedAt: jobApplications.statusUpdatedAt,
        updatedAt: jobApplications.updatedAt,
      });
    if (!row) return { success: false as const, message: "আবেদনটি পাওয়া যায়নি" };
    const status = asStatus(row.status);

    if (statusChanged) {
      await sendStatusSms({
        phone: current.phone,
        name: current.name,
        applicationNo: current.applicationNo,
        status,
        rejectReason: row.rejectReason,
      });
      if (status === "interview") await sendInterviewVoiceCall(current.phone);
    }

    revalidatePath("/job-applications");
    return {
      success: true as const,
      message:
        input.status !== undefined
          ? "স্ট্যাটাস আপডেট হয়েছে"
          : input.rejectReason !== undefined
            ? "বাতিলের কারণ সেভ হয়েছে"
            : "নোট সেভ হয়েছে",
      data: { ...row, status },
    };
  } catch (error) {
    console.error("updateJobApplication error:", error);
    return { success: false as const, message: "আপডেট করা যায়নি" };
  }
}

export async function deleteJobApplication(id: string) {
  if (!(await requireAdmin())) return UNAUTHORIZED;
  try {
    const [row] = await db
      .delete(jobApplications)
      .where(eq(jobApplications.id, String(id)))
      .returning({ photoKey: jobApplications.photoKey, cvKey: jobApplications.cvKey });
    if (!row) return { success: false as const, message: "আবেদনটি পাওয়া যায়নি" };

    // Best effort: the row is gone either way; a failed object delete is swallowed.
    await deleteKeys([row.photoKey, row.cvKey]);
    revalidatePath("/job-applications");
    return { success: true as const, message: "আবেদনটি মুছে ফেলা হয়েছে" };
  } catch (error) {
    console.error("deleteJobApplication error:", error);
    return { success: false as const, message: "মুছে ফেলা যায়নি" };
  }
}
