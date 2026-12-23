// Shared between the public form, the server action and the admin list.
// (Kept out of the "use server" action file, which may only export async functions.)

export const JOB_STATUSES = ["new", "shortlisted", "interview", "hired", "rejected"] as const;
export type JobApplicationStatus = (typeof JOB_STATUSES)[number];

export const JOB_STATUS_LABELS: Record<JobApplicationStatus, string> = {
  new: "নতুন",
  shortlisted: "বাছাইকৃত",
  interview: "ইন্টারভিউ",
  hired: "নিয়োগপ্রাপ্ত",
  rejected: "বাতিল",
};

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
