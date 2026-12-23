import JobApplyPage from "@/components/features/job-applications/JobApplyPage";
import { contactDetails } from "@/constants";
import { BRAND_DOMAIN } from "@/constants/domains";
import { safeJobPageSlug } from "@/lib/job-applications/constants";
import { getJobPageInfo } from "@/lib/job-applications/posts";
import { sitePagePublicUrl } from "@/lib/site-pages/urls";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "অনলাইন চাকরির আবেদন ফর্ম | এস ই ইলেকট্রনিকস বিডি",
  description: "এস ই ইলেকট্রনিকস বিডি-তে চাকরির জন্য অনলাইনে আবেদন করুন। আবেদন করতে কোনো টাকা লাগে না।",
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * PUBLIC online job application form (no login), linked from the job circular
 * page:  /job-apply?post=<post name>&page=<site page slug, default "job">
 * A wrong / unpublished slug never errors — the form just falls back to a
 * free-text post input.
 */
export default async function JobApply({
  searchParams,
}: {
  searchParams: Promise<{ post?: string | string[]; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const pageSlug = safeJobPageSlug(first(params.page));
  const initialPost = first(params.post).replace(/\s+/g, " ").trim().slice(0, 150);
  const info = await getJobPageInfo(pageSlug);

  return (
    <JobApplyPage
      pageSlug={pageSlug}
      posts={info.posts}
      initialPost={initialPost}
      hotline={info.phone || contactDetails.customerCare}
      backUrl={info.found ? sitePagePublicUrl(pageSlug) : `https://${BRAND_DOMAIN}/`}
      backLabel={info.found ? "নিয়োগ বিজ্ঞপ্তিতে ফিরে যান" : "হোম পেজে ফিরে যান"}
    />
  );
}
