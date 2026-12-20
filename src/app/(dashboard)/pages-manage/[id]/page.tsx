import { getSitePageAdmin } from "@/actions/sitePageActions";
import { SitePageEditor, type EditorPage } from "@/components/features/site-pages";
import { verifySession } from "@/lib";
import { IPS_CARE_TEMPLATE } from "@/lib/site-pages/templates";
import { normalizePage } from "@/lib/site-pages/types";
import { sitePagePublicUrl } from "@/lib/site-pages/urls";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const TEMPLATES: Record<string, typeof IPS_CARE_TEMPLATE> = { "ips-care": IPS_CARE_TEMPLATE };

/** A blank page that already has the SE look (theme, topbar, footer brand). */
function blankPage(): EditorPage {
  const base = normalizePage({
    slug: "",
    title: "",
    status: "draft",
    theme: IPS_CARE_TEMPLATE.theme,
    topbar: IPS_CARE_TEMPLATE.topbar,
    hero: { enabled: true, eyebrow: "", title: "", subtitle: "", sideItems: [] },
    blocks: [],
    footer: { title: "SE ELECTRONICS • SYLHET", lines: [], note: "" },
    contact: IPS_CARE_TEMPLATE.contact,
  });
  return { ...base, id: null };
}

export default async function SitePageEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ template?: string }>;
}) {
  const session = await verifySession(false, "admin");
  if (!session) redirect("/login");

  const { id } = await params;
  const { template } = await searchParams;
  const publicBase = sitePagePublicUrl("").replace(/\/$/, "");

  if (id === "new") {
    let initial = blankPage();
    const t = template ? TEMPLATES[template] : undefined;
    if (t) {
      const n = normalizePage(t);
      // A copy of the template: new draft with its own slug.
      initial = { ...n, id: null, status: "draft", slug: `${n.slug}-${Date.now().toString(36).slice(-4)}` };
    }
    return <SitePageEditor initial={initial} publicBase={publicBase} />;
  }

  if (!/^[0-9a-f-]{36}$/i.test(id)) redirect("/pages-manage");
  const res = await getSitePageAdmin(id);
  if (!res.success) {
    return (
      <div className="flex flex-col items-start gap-3 p-4">
        <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{res.message}</p>
        <Link href="/pages-manage" className="text-sm font-bold text-[#0b3d91]">
          ← সব পেজ
        </Link>
      </div>
    );
  }
  return <SitePageEditor key={res.data.id} initial={{ ...res.data }} publicBase={publicBase} />;
}
