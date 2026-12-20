import { getSitePagesAdmin } from "@/actions/sitePageActions";
import { SitePageList } from "@/components/features/site-pages";
import { verifySession } from "@/lib";
import { sitePagePublicUrl } from "@/lib/site-pages/urls";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function PagesManagePage() {
  const session = await verifySession(false, "admin");
  if (!session) redirect("/login");

  const res = await getSitePagesAdmin();

  return (
    <SitePageList
      initialPages={res.success ? res.data : []}
      loadError={res.success ? null : res.message}
      publicBase={sitePagePublicUrl("").replace(/\/$/, "")}
    />
  );
}
