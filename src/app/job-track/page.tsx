import JobTrackPage from "@/components/features/job-applications/JobTrackPage";
import { contactDetails } from "@/constants";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "আবেদনের অবস্থা দেখুন | এস ই ইলেকট্রনিকস বিডি",
  description: "আবেদন নম্বর ও মোবাইল নম্বর দিয়ে এস ই ইলেকট্রনিকস বিডি-তে আপনার চাকরির আবেদনের বর্তমান অবস্থা দেখুন।",
};

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * PUBLIC job application tracking (no login):  /job-track?no=<application number>
 * Only the application number may be prefilled from the URL — the phone is
 * always typed by the applicant and never put in a URL.
 */
export default async function JobTrack({
  searchParams,
}: {
  searchParams: Promise<{ no?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialNo = first(params.no)
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 20);

  return <JobTrackPage initialNo={initialNo} hotline={contactDetails.customerCare} />;
}
