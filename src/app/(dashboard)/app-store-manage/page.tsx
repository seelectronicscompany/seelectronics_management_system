import { getStoreAppsAdmin } from "@/actions/storeAppActions";
import { StoreAppManager } from "@/components/features/store-apps";
import { BRAND_DOMAIN } from "@/constants/domains";
import { verifySession } from "@/lib";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AppStoreManagePage() {
  const session = await verifySession(false, "admin");
  if (!session) redirect("/login");

  const res = await getStoreAppsAdmin();

  // Customer-facing store address; in dev there is no apps.* host, so links
  // stay on the current origin.
  const publicBaseUrl = process.env.NODE_ENV === "production" ? `https://apps.${BRAND_DOMAIN}` : "";

  return (
    <StoreAppManager
      initialApps={res.success ? res.data : []}
      loadError={res.success ? null : res.message}
      publicBaseUrl={publicBaseUrl}
    />
  );
}
