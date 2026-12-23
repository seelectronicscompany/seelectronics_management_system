// Shared between the public form, the server action and the admin list.
// (Kept out of the "use server" action file, which may only export async functions.)

export const JOB_STATUSES = [
  "pending",
  "processing",
  "address_check",
  "nid_check",
  "interview",
  "hired",
  "waiting_list",
  "nid_failed",
  "address_failed",
  "rejected",
] as const;
export type JobApplicationStatus = (typeof JOB_STATUSES)[number];

/** Short name (step name in the timeline, admin filter / select). */
export const JOB_STATUS_LABELS: Record<JobApplicationStatus, string> = {
  pending: "আবেদন অপেক্ষমাণ",
  processing: "প্রক্রিয়াধীন",
  address_check: "ঠিকানা যাচাই",
  nid_check: "এনআইডি যাচাই",
  interview: "সাক্ষাৎকার",
  hired: "নিয়োগপ্রাপ্ত",
  waiting_list: "অপেক্ষমাণ তালিকা",
  nid_failed: "এনআইডি যাচাইয়ে ত্রুটি",
  address_failed: "ভুল ঠিকানা",
  rejected: "আবেদন বাতিল",
};

/** Headline of the applicant's CURRENT status (tracking page, SMS). */
export const JOB_STATUS_TITLES: Record<JobApplicationStatus, string> = {
  pending: "আবেদন অপেক্ষমাণ",
  processing: "প্রক্রিয়াধীন",
  address_check: "ঠিকানা যাচাই চলমান",
  nid_check: "এনআইডি যাচাই চলমান",
  interview: "সাক্ষাৎকারের জন্য নির্বাচিত",
  hired: "নিয়োগপ্রাপ্ত",
  waiting_list: "অপেক্ষমাণ তালিকা",
  nid_failed: "এনআইডি যাচাইয়ে ত্রুটি",
  address_failed: "ভুল ঠিকানা",
  rejected: "আবেদন বাতিল",
};

/** The owner's wording per status, written for the applicant (public tracking page). */
export const JOB_STATUS_HINTS: Record<JobApplicationStatus, string> = {
  pending:
    "আপনার আবেদনটি সফলভাবে গৃহীত হয়েছে এবং বর্তমানে প্রাথমিক পর্যালোচনার অপেক্ষায় রয়েছে। আমাদের নিয়োগ বিভাগ পর্যায়ক্রমে সকল আবেদন যাচাই করছে। অনুগ্রহ করে আপনার ট্র্যাকিং নম্বরটি সংরক্ষণ করুন এবং নিয়মিত অবস্থা পরীক্ষা করুন। আপনার ধৈর্যের জন্য ধন্যবাদ।",
  processing:
    "আপনার আবেদনটি বর্তমানে প্রক্রিয়াধীন রয়েছে। আপনার শিক্ষাগত যোগ্যতা, অভিজ্ঞতা ও সংযুক্ত কাগজপত্র গুরুত্বসহকারে যাচাই করা হচ্ছে। এই ধাপ সম্পন্ন হলে পরবর্তী কার্যক্রম সম্পর্কে আপনাকে অবহিত করা হবে।",
  address_check:
    "আপনার আবেদনে উল্লিখিত বর্তমান ও স্থায়ী ঠিকানা যাচাইয়ের কার্যক্রম চলমান রয়েছে। প্রয়োজনে আমাদের প্রতিনিধি আপনার সাথে যোগাযোগ করতে পারেন। অনুগ্রহ করে আপনার মোবাইল নম্বরটি সচল রাখুন এবং চাহিদা অনুযায়ী তথ্য দিয়ে সহযোগিতা করুন।",
  nid_check:
    "আপনার জাতীয় পরিচয়পত্রের তথ্য বর্তমানে যাচাই করা হচ্ছে। আবেদনে প্রদত্ত নাম, জন্মতারিখ ও এনআইডি নম্বর পরিচয়পত্রের তথ্যের সাথে মিলিয়ে দেখা হচ্ছে। যাচাই সম্পন্ন হলে আপনার আবেদন পরবর্তী ধাপে অগ্রসর হবে।",
  interview:
    "অভিনন্দন! প্রাথমিক বাছাইয়ে উত্তীর্ণ হওয়ায় আপনাকে সাক্ষাৎকারের জন্য নির্বাচিত করা হয়েছে। অনুগ্রহ করে নির্ধারিত সময়ের অন্তত ৩০ মিনিট আগে উপস্থিত হোন এবং এনআইডি, জীবনবৃত্তান্ত, সকল সনদের মূল ও ফটোকপি এবং পাসপোর্ট সাইজের ছবি সঙ্গে আনুন।",
  hired:
    "আন্তরিক অভিনন্দন! আপনাকে নিয়োগের জন্য চূড়ান্তভাবে নির্বাচিত করা হয়েছে। নিয়োগপত্র, যোগদানের তারিখ ও প্রয়োজনীয় নির্দেশনা শীঘ্রই আপনার ইমেইল বা মোবাইলে পাঠানো হবে। আমাদের প্রতিষ্ঠানে আপনাকে স্বাগতম এবং আপনার সফল কর্মজীবন কামনা করছি।",
  waiting_list:
    "আপনাকে অপেক্ষমাণ তালিকায় অন্তর্ভুক্ত করা হয়েছে। নির্বাচিত কোনো প্রার্থী যোগদান না করলে অথবা নতুন পদ শূন্য হলে মেধাক্রম অনুযায়ী আপনার সাথে যোগাযোগ করা হবে। অনুগ্রহ করে আপনার যোগাযোগের মাধ্যমগুলো সচল রাখুন।",
  nid_failed:
    "আপনার প্রদত্ত এনআইডি তথ্য যাচাইকালে অসামঞ্জস্য পাওয়া গেছে। অনুগ্রহ করে এনআইডি নম্বর, নাম ও জন্মতারিখ পুনরায় পরীক্ষা করুন এবং নির্ধারিত সময়ের মধ্যে সঠিক তথ্য ও পরিচয়পত্রের স্পষ্ট কপি জমা দিন। অন্যথায় আপনার আবেদনটি স্থগিত বা বাতিল হতে পারে।",
  address_failed:
    "যাচাইকালে আপনার প্রদত্ত ঠিকানাটি সঠিক বলে নিশ্চিত করা সম্ভব হয়নি। অনুগ্রহ করে গ্রাম বা বাড়ি নম্বর, ডাকঘর, থানা ও জেলাসহ সঠিক ঠিকানা এবং প্রমাণপত্র নির্ধারিত সময়ের মধ্যে জমা দিন। নির্ধারিত সময়ে সংশোধন না করলে আবেদনটি বাতিল বলে গণ্য হতে পারে।",
  rejected:
    "দুঃখের সাথে জানানো যাচ্ছে যে, নির্ধারিত শর্ত ও বাছাই প্রক্রিয়ার ভিত্তিতে আপনার আবেদনটি পরবর্তী ধাপের জন্য বিবেচনা করা সম্ভব হয়নি। আমাদের প্রতিষ্ঠানে আগ্রহ প্রকাশের জন্য আপনাকে ধন্যবাদ। ভবিষ্যৎ নিয়োগ বিজ্ঞপ্তিতে পুনরায় আবেদন করার জন্য আপনাকে উৎসাহিত করছি।",
};

/**
 * Statuses where the admin writes a note the applicant sees (stored in the
 * `rejectReason` column): the reject reason (required), the interview date /
 * time / place, or the deadline for a failed verification.
 */
export const JOB_NOTE_STATUSES: Partial<
  Record<JobApplicationStatus, { label: string; shown: string; placeholder: string; required: boolean }>
> = {
  rejected: { label: "বাতিলের কারণ", shown: "কারণ", placeholder: "যেমন: প্রয়োজনীয় অভিজ্ঞতা নেই / দেওয়া তথ্য সঠিক পাওয়া যায়নি", required: true },
  interview: { label: "সাক্ষাৎকারের তারিখ, সময় ও স্থান", shown: "তারিখ, সময় ও স্থান", placeholder: "যেমন: ২৮ ডিসেম্বর, সকাল ১০টা — এস ই ইলেকট্রনিকস অফিস, সিলেট", required: false },
  nid_failed: { label: "জমা দেওয়ার শেষ তারিখ / নির্দেশনা", shown: "শেষ তারিখ / নির্দেশনা", placeholder: "যেমন: ৩০ ডিসেম্বরের মধ্যে এনআইডির স্পষ্ট কপি জমা দিন", required: false },
  address_failed: { label: "জমা দেওয়ার শেষ তারিখ / নির্দেশনা", shown: "শেষ তারিখ / নির্দেশনা", placeholder: "যেমন: ৩০ ডিসেম্বরের মধ্যে সঠিক ঠিকানা ও প্রমাণপত্র জমা দিন", required: false },
  waiting_list: { label: "আবেদনকারীর জন্য নোট (ঐচ্ছিক)", shown: "নোট", placeholder: "যেমন: অপেক্ষমাণ তালিকায় আপনার ক্রম ৩", required: false },
};

/** Off-pipeline statuses -> the pipeline step they sit at, and their colour tone. */
export const JOB_SIDE_STATUSES: Partial<Record<JobApplicationStatus, { at: JobApplicationStatus; tone: "red" | "amber" }>> = {
  waiting_list: { at: "interview", tone: "amber" },
  nid_failed: { at: "nid_check", tone: "red" },
  address_failed: { at: "address_check", tone: "red" },
};

/** Sub-title of a pipeline step that is already finished / not reached yet (tracking page). */
export const JOB_STEP_DONE: Record<JobApplicationStatus, string> = {
  pending: "আপনার আবেদন আমরা পেয়েছি।",
  processing: "আবেদনের তথ্য যাচাই-বাছাই শেষ হয়েছে।",
  address_check: "আপনার ঠিকানা যাচাই সম্পন্ন হয়েছে।",
  nid_check: "জাতীয় পরিচয়পত্র যাচাই সম্পন্ন হয়েছে।",
  interview: "সাক্ষাৎকার সম্পন্ন হয়েছে।",
  hired: "আপনাকে নিয়োগ দেওয়া হয়েছে।",
  waiting_list: "",
  nid_failed: "",
  address_failed: "",
  rejected: "",
};
export const JOB_STEP_UPCOMING: Record<JobApplicationStatus, string> = {
  pending: "আবেদন জমা হওয়ার পর এই ধাপ শুরু হয়।",
  processing: "আবেদনের তথ্য যাচাই-বাছাই করা হবে।",
  address_check: "আপনার দেওয়া ঠিকানা যাচাই করা হবে।",
  nid_check: "জাতীয় পরিচয়পত্রের তথ্য যাচাই করা হবে।",
  interview: "বাছাই হলে এসএমএস ও ফোন কলে সাক্ষাৎকারের জন্য ডাকা হবে।",
  hired: "সাক্ষাৎকারে উত্তীর্ণ হলে নিয়োগ দেওয়া হবে।",
  waiting_list: "",
  nid_failed: "",
  address_failed: "",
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
