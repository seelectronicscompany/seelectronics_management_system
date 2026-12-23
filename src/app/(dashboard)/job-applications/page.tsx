import { getJobApplications } from "@/actions/jobApplicationActions";
import JobApplicationList from "@/components/features/job-applications/JobApplicationList";
import { verifySession } from "@/lib";
import { BRAND_DOMAIN } from "@/constants/domains";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function JobApplicationsPage() {
  const session = await verifySession(false, "admin");
  if (!session) redirect("/login");

  const res = await getJobApplications();

  return (
    <JobApplicationList
      initialItems={res.success ? res.data : []}
      loadError={res.success ? null : res.message}
      formUrl={`https://admin.${BRAND_DOMAIN}/job-apply`}
    />
  );
}
