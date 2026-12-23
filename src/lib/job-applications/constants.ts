// Shared between the public form, the server action and the admin list.
// (Kept out of the "use server" action file, which may only export async functions.)

export const JOB_STATUSES = [
  "pending",
  "processing",
  "address_check",
  "nid_check",
  "interview",
  "hired",
  "rejected",
] as const;
export type JobApplicationStatus = (typeof JOB_STATUSES)[number];

export const JOB_STATUS_LABELS: Record<JobApplicationStatus, string> = {
  pending: "পেন্ডিং",
  processing: "প্রসেসিং",
  address_check: "ঠিকানা যাচাই",
  nid_check: "এনআইডি যাচাই",
  interview: "ইন্টারভিউ",
  hired: "নিয়োগপ্রাপ্ত",
  rejected: "বাতিল",
};

/** One short sentence per status, written for the applicant (public tracking page). */
export const JOB_STATUS_HINTS: Record<JobApplicationStatus, string> = {
  pending: "আপনার আবেদন জমা হয়েছে, যাচাইয়ের অপেক্ষায় আছে।",
  processing: "আপনার আবেদনটি যাচাই-বাছাই করা হচ্ছে।",
  address_check: "আপনার দেওয়া ঠিকানা যাচাই করা হচ্ছে।",
  nid_check: "আপনার জাতীয় পরিচয়পত্রের তথ্য যাচাই করা হচ্ছে।",
  interview: "আপনাকে ইন্টারভিউর জন্য নির্বাচন করা হয়েছে। সময় ও স্থান ফোনে জানানো হবে।",
  hired: "অভিনন্দন! আপনাকে নিয়োগের জন্য চূড়ান্তভাবে নির্বাচন করা হয়েছে।",
  rejected: "দুঃখিত, আপনার আবেদনটি বাতিল করা হয়েছে।",
};

/** Sub-title of a pipeline step that is already finished / not reached yet (tracking page). */
export const JOB_STEP_DONE: Record<JobApplicationStatus, string> = {
  pending: "আপনার আবেদন আমরা পেয়েছি।",
  processing: "আবেদনের তথ্য যাচাই-বাছাই শেষ হয়েছে।",
  address_check: "আপনার ঠিকানা যাচাই সম্পন্ন হয়েছে।",
  nid_check: "জাতীয় পরিচয়পত্র যাচাই সম্পন্ন হয়েছে।",
  interview: "ইন্টারভিউ সম্পন্ন হয়েছে।",
  hired: "আপনাকে নিয়োগ দেওয়া হয়েছে।",
  rejected: "",
};
export const JOB_STEP_UPCOMING: Record<JobApplicationStatus, string> = {
  pending: "আবেদন জমা হওয়ার পর এই ধাপ শুরু হয়।",
  processing: "আবেদনের তথ্য যাচাই-বাছাই করা হবে।",
  address_check: "আপনার দেওয়া ঠিকানা যাচাই করা হবে।",
  nid_check: "জাতীয় পরিচয়পত্রের তথ্য যাচাই করা হবে।",
  interview: "বাছাই হলে এসএমএস ও ফোন কলে ইন্টারভিউর জন্য ডাকা হবে।",
  hired: "ইন্টারভিউতে উত্তীর্ণ হলে নিয়োগ দেওয়া হবে।",
  rejected: "",
};

/** The ordered steps of a successful application. "rejected" is off-pipeline. */
export const JOB_PIPELINE = [
  "pending",
  "processing",
  "address_check",
  "nid_check",
  "interview",
  "hired",
] as const satisfies readonly JobApplicationStatus[];

/** Statuses used before the tracking pipeline existed -> their current equivalent. */
export const LEGACY_JOB_STATUS_MAP: Record<string, JobApplicationStatus> = {
  new: "pending",
  shortlisted: "processing",
};

/** A DB status string -> the typed status (legacy values mapped, unknown -> "pending"). */
export const toJobStatus = (v: unknown): JobApplicationStatus => {
  const s = String(v ?? "");
  if ((JOB_STATUSES as readonly string[]).includes(s)) return s as JobApplicationStatus;
  return LEGACY_JOB_STATUS_MAP[s] ?? "pending";
};

/** Public page where an applicant checks the status of their application. */
export const JOB_TRACK_URL = "https://seelectronicsbd.com/page/job-track";
export const JOB_APPLY_PUBLIC_URL = "https://seelectronicsbd.com/page/job-apply";

export const REJECT_REASON_MAX = 500;

export const EDUCATION_OPTIONS = [
  "পঞ্চম শ্রেণি",
  "অষ্টম শ্রেণি",
  "এসএসসি",
  "এইচএসসি",
  "ডিপ্লোমা",
  "স্নাতক",
  "স্নাতকোত্তর",
  "অন্যান্য",
] as const;

export const GENDER_LABELS: Record<string, string> = { male: "পুরুষ", female: "মহিলা", other: "অন্যান্য" };

/** Value of the "other post" option in the post select (reveals a free-text input). */
export const OTHER_POST_VALUE = "__other__";

export const DEFAULT_JOB_PAGE_SLUG = "job";

/** A site page slug, or the default when the value is missing / malformed. */
export const safeJobPageSlug = (v: unknown) => {
  const s = typeof v === "string" ? v.toLowerCase().trim() : "";
  return /^[a-z0-9-]{1,120}$/.test(s) ? s : DEFAULT_JOB_PAGE_SLUG;
};

/** Per-file upload limit (same env the other upload forms use). */
export const jobUploadMaxMb = () => {
  const n = Number(process.env.NEXT_PUBLIC_MAX_IMAGE_SIZE_MB || 2);
  return Number.isFinite(n) && n > 0 ? n : 2;
};
