"use client";

import { discardSitePageUploads, saveSitePage } from "@/actions/sitePageActions";
import { renderSitePageHtml } from "@/lib/site-pages/render";
import {
  BLOCK_TYPES,
  defaultTheme,
  newBlock,
  slugify,
  THEME_LABELS,
  THEME_STYLES,
  type NormalizedPage,
  type SiteBlock,
  type SiteBlockType,
} from "@/lib/site-pages/types";
import { ArrowLeft, ExternalLink, Loader2, Monitor, Plus, RotateCcw, Save, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import BlockEditor from "./BlockEditor";
import {
  ColorInput,
  Field,
  ImageInput,
  inputCls,
  ListEditor,
  Panel,
  TextArea,
  TextInput,
  MARKUP_HINT,
  Toggle,
  UploadTracker,
  useOrigin,
} from "./fields";

export type EditorPage = NormalizedPage & { id: string | null; updatedAt?: Date | string };

const HERO_POSITIONS = [
  { v: "center", l: "মাঝখান" },
  { v: "72% center", l: "ডান দিক ঘেঁষে" },
  { v: "right center", l: "একদম ডানে" },
  { v: "left center", l: "বামে" },
  { v: "center top", l: "উপরে" },
  { v: "center bottom", l: "নিচে" },
];

const SIDE_COLORS = ["#0867b2", "#168bd0", "#0d9b6a", "#7a4fd6", "#e0661b", "#073b78"];

export default function SitePageEditor({ initial, publicBase }: { initial: EditorPage; publicBase: string }) {
  const publicUrl = (slug: string) => `${publicBase.replace(/\/+$/, "")}/${slug}`;
  const router = useRouter();
  const [p, setP] = useState<EditorPage>(initial);
  const [saving, setSaving] = useState(false);
  const [savedSnap, setSavedSnap] = useState(() => JSON.stringify(initial));
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const [previewMode, setPreviewMode] = useState<"mobile" | "desktop">("mobile");
  const [showPreview, setShowPreview] = useState(false);
  const [addType, setAddType] = useState<SiteBlockType>("tiles");
  const sessionKeys = useRef<string[]>([]);

  const dirty = JSON.stringify(p) !== savedSnap;

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const track = useCallback((key: string) => {
    sessionKeys.current.push(key);
  }, []);

  const set = <K extends keyof EditorPage>(k: K, v: EditorPage[K]) => setP((s) => ({ ...s, [k]: v }));
  const setHero = (patch: Partial<EditorPage["hero"]>) => setP((s) => ({ ...s, hero: { ...s.hero, ...patch } }));
  const setTopbar = (patch: Partial<EditorPage["topbar"]>) => setP((s) => ({ ...s, topbar: { ...s.topbar, ...patch } }));
  const setFooter = (patch: Partial<EditorPage["footer"]>) => setP((s) => ({ ...s, footer: { ...s.footer, ...patch } }));
  const setContact = (patch: Partial<EditorPage["contact"]>) =>
    setP((s) => ({ ...s, contact: { ...s.contact, ...patch } }));
  const setBlocks = (fn: (b: SiteBlock[]) => SiteBlock[]) => setP((s) => ({ ...s, blocks: fn(s.blocks) }));

  // ---- live preview (same renderer as the public page) ----
  const origin = useOrigin();
  const deferred = useDeferredValue(p);
  const previewHtml = useMemo(() => {
    if (!origin) return "";
    try {
      return renderSitePageHtml(deferred, { mediaBase: origin, preview: true });
    } catch {
      return "<p style='font-family:sans-serif;padding:20px'>প্রিভিউ দেখানো যাচ্ছে না</p>";
    }
  }, [deferred, origin]);

  const save = async (statusOverride?: "published" | "draft") => {
    const body = { ...p, status: statusOverride ?? p.status };
    if (!body.title.trim()) return toast.error("পেজের শিরোনাম দিন");
    if (!slugify(body.slug)) return toast.error("লিংক (slug) ইংরেজি অক্ষর/সংখ্যা দিয়ে লিখুন, যেমন: ips-care");
    setSaving(true);
    try {
      const res = await saveSitePage(body);
      if (!res.success) {
        toast.error(res.message || "সংরক্ষণ করা যায়নি");
        return;
      }
      const saved: EditorPage = res.data;
      setP(saved);
      setSavedSnap(JSON.stringify(saved));
      // Uploads replaced/removed before saving are deleted (the server keeps any key a page uses).
      const keys = sessionKeys.current;
      sessionKeys.current = [];
      if (keys.length) discardSitePageUploads(keys).catch(() => {});
      toast.success(res.message);
      if (!p.id) router.replace(`/pages-manage/${saved.id}`);
      else router.refresh();
    } catch {
      toast.error("সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  const leave = () => {
    if (dirty && !confirm("পরিবর্তনগুলো সংরক্ষণ করা হয়নি। সংরক্ষণ না করে বের হবেন?")) return;
    const keys = sessionKeys.current;
    sessionKeys.current = [];
    if (keys.length) discardSitePageUploads(keys).catch(() => {});
    router.push("/pages-manage");
  };

  const moveBlock = (i: number, d: -1 | 1) =>
    setBlocks((list) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const addBlock = () => {
    setBlocks((list) => [...list, newBlock(addType)]);
    toast.info("নতুন ব্লক নিচে যোগ হয়েছে");
  };

  const anchors = p.blocks.filter((b) => b.anchor).map((b) => `#${b.anchor}`);
  const liveUrl = p.id ? `/p/${p.slug}` : null;

  return (
    <UploadTracker.Provider value={track}>
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 z-20 -mx-1 flex flex-wrap items-center gap-2 border-b bg-white/95 px-1 pb-3 pt-1 backdrop-blur">
          <button
            type="button"
            onClick={leave}
            className="h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
          >
            <ArrowLeft size={16} /> সব পেজ
          </button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold">{p.id ? "পেজ এডিট" : "নতুন পেজ"}: {p.title || "—"}</h2>
            <p className="text-xs text-[#5b6784]">
              {p.status === "published" ? (
                <span className="font-bold text-emerald-700">● প্রকাশিত (লাইভ)</span>
              ) : (
                <span className="font-bold text-slate-500">● খসড়া (লাইভ নেই)</span>
              )}
              {dirty && <span className="ml-2 font-bold text-amber-600">· সংরক্ষণ করা হয়নি</span>}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm font-bold text-[#0b3d91] xl:hidden"
          >
            {showPreview ? "এডিটর" : "প্রিভিউ"}
          </button>
          {liveUrl && (
            <a
              href={liveUrl}
              target="_blank"
              rel="noreferrer"
              className="h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
            >
              <ExternalLink size={15} /> লাইভ দেখুন
            </a>
          )}
          {p.status === "draft" ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => save("published")}
              className="h-10 rounded-md bg-emerald-600 px-3 text-sm font-bold text-white disabled:opacity-60"
            >
              সংরক্ষণ ও প্রকাশ
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                if (confirm("পেজটি খসড়া করলে আর লাইভ দেখা যাবে না। নিশ্চিত?")) save("draft");
              }}
              className="h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm font-bold text-slate-600 disabled:opacity-60"
            >
              খসড়া করুন
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => save()}
            className="h-10 rounded-md bg-[#0b3d91] px-4 text-sm font-bold text-white inline-flex items-center gap-1.5 hover:bg-[#1b5fd0] disabled:opacity-60"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} সংরক্ষণ
          </button>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
          {/* ---------------- Form ---------------- */}
          <div className={`flex min-w-0 flex-col gap-3 ${showPreview ? "hidden xl:flex" : ""}`}>
            <Panel title="পেজের তথ্য" subtitle="শিরোনাম, লিংক, যোগাযোগ নম্বর" defaultOpen={!p.id}>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  label="পেজের শিরোনাম (ব্রাউজার ট্যাব / শেয়ার)"
                  value={p.title}
                  maxLength={200}
                  onChange={(v) => {
                    set("title", v);
                    if (!slugTouched && slugify(v)) set("slug", slugify(v));
                  }}
                />
                <Field label="লিংক (slug) — শুধু ইংরেজি" hint={`পাবলিক লিংক: ${publicUrl(slugify(p.slug) || "…")}`}>
                  <input
                    className={inputCls}
                    dir="ltr"
                    value={p.slug}
                    placeholder="ips-care"
                    onChange={(e) => {
                      setSlugTouched(true);
                      set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                    }}
                    onBlur={() => set("slug", slugify(p.slug))}
                  />
                </Field>
              </div>
              <TextArea
                label="সংক্ষিপ্ত বিবরণ (গুগল / ফেসবুক শেয়ারে দেখাবে)"
                value={p.description}
                rows={2}
                maxLength={500}
                onChange={(v) => set("description", v)}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <TextInput
                  label="কল নম্বর"
                  value={p.contact.phone}
                  dir="ltr"
                  placeholder="01322247774"
                  onChange={(v) => setContact({ phone: v })}
                />
                <TextInput
                  label="হোয়াটসঅ্যাপ নম্বর"
                  value={p.contact.whatsapp}
                  dir="ltr"
                  placeholder="8801322247773"
                  hint="দেশের কোডসহ (880…)"
                  onChange={(v) => setContact({ whatsapp: v })}
                />
                <TextInput
                  label="তালিকায় ক্রম"
                  value={String(p.sortOrder)}
                  dir="ltr"
                  onChange={(v) => set("sortOrder", Number(v.replace(/[^\d-]/g, "")) || 0)}
                />
              </div>
              <Toggle
                label="ভাসমান কল ও হোয়াটসঅ্যাপ বাটন দেখান"
                checked={p.contact.showFab}
                onChange={(v) => setContact({ showFab: v })}
              />
            </Panel>

            <Panel title="টপবার (একদম উপরের অংশ)" subtitle={`${p.topbar.brand} · ${p.topbar.tag}`}>
              <div className="grid gap-3 sm:grid-cols-3">
                <TextInput label="ব্র্যান্ডের নাম" value={p.topbar.brand} onChange={(v) => setTopbar({ brand: v })} />
                <TextInput label="ডানের ট্যাগ" value={p.topbar.tag} onChange={(v) => setTopbar({ tag: v })} />
                <TextInput
                  label="লোগো লেখা"
                  value={p.topbar.logoText}
                  maxLength={6}
                  onChange={(v) => setTopbar({ logoText: v })}
                />
              </div>
              <ImageInput
                label="লোগো ছবি (ঐচ্ছিক — দিলে লোগো লেখার বদলে দেখাবে)"
                kind="icon"
                value={p.topbar.logoImage}
                onChange={(v) => setTopbar({ logoImage: v })}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  label="ব্র্যান্ডের নামের রঙিন অংশ (ঐচ্ছিক)"
                  value={p.topbar.brandAccent}
                  placeholder="ELECTRONICS"
                  hint="নামের পরে অ্যাকসেন্ট রঙে দেখাবে"
                  onChange={(v) => setTopbar({ brandAccent: v })}
                />
                <TextInput
                  label="লোগোতে ক্লিক করলে লিংক (ঐচ্ছিক)"
                  value={p.topbar.href}
                  dir="ltr"
                  placeholder="https://seelectronicsbd.com/"
                  onChange={(v) => setTopbar({ href: v.trim() })}
                />
              </div>
              <ListEditor
                label="টপবারের মেনু লিংক (ঐচ্ছিক)"
                items={p.topbar.links}
                max={6}
                addLabel="মেনু লিংক যোগ করুন"
                make={() => ({ label: "", href: "", highlight: false })}
                onChange={(links) => setTopbar({ links })}
                render={(it, setIt) => (
                  <>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <TextInput label="লেখা" value={it.label} maxLength={40} onChange={(v) => setIt({ ...it, label: v })} />
                      <TextInput
                        label="লিংক বা ফোন নম্বর"
                        value={it.href}
                        dir="ltr"
                        placeholder="#faq · /page/warranty · 01322247773"
                        onChange={(v) => setIt({ ...it, href: v.trim() })}
                      />
                    </div>
                    <Toggle
                      label="রঙিন বাটন (মোবাইলেও দেখাবে)"
                      checked={it.highlight}
                      onChange={(v) => setIt({ ...it, highlight: v })}
                    />
                  </>
                )}
              />
              <p className="text-[11px] text-[#7a86a1]">সাধারণ মেনু লিংক শুধু “নোটিশ” ডিজাইনে বড় স্ক্রিনে দেখায়; রঙিন বাটন সবখানে দেখায়।</p>
            </Panel>

            <Panel title="হিরো ব্যানার" subtitle={p.hero.title.replace(/\n/g, " ") || "—"}>
              <Toggle label="হিরো ব্যানার দেখান" checked={p.hero.enabled} onChange={(v) => setHero({ enabled: v })} />
              <ImageInput
                label="ব্যানারের ছবি"
                value={p.hero.image}
                hint="আপনার দোকান / টিম / পণ্যের ছবি দিন — ব্যানারের পেছনে দেখাবে"
                onChange={(v) => setHero({ image: v })}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label={`ছবির স্বচ্ছতা: ${Math.round(p.hero.imageOpacity * 100)}%`}>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={Math.round(p.hero.imageOpacity * 100)}
                    onChange={(e) => setHero({ imageOpacity: Number(e.target.value) / 100 })}
                    className="accent-[#0b3d91]"
                  />
                </Field>
                <Field label="ছবি কোথায় দেখাবে">
                  <select
                    className={inputCls}
                    value={p.hero.imageSide}
                    onChange={(e) => setHero({ imageSide: e.target.value as "full" | "right" | "left" })}
                  >
                    <option value="full">পুরো ব্যানারে</option>
                    <option value="right">ডান পাশে (হালকা মিলিয়ে)</option>
                    <option value="left">বাম পাশে (হালকা মিলিয়ে)</option>
                  </select>
                </Field>
                <Field label="ছবির কোন অংশ দেখাবে">
                  <select
                    className={inputCls}
                    value={p.hero.imagePosition}
                    onChange={(e) => setHero({ imagePosition: e.target.value })}
                  >
                    {!HERO_POSITIONS.some((o) => o.v === p.hero.imagePosition) && (
                      <option value={p.hero.imagePosition}>{p.hero.imagePosition}</option>
                    )}
                    {HERO_POSITIONS.map((o) => (
                      <option key={o.v} value={o.v}>
                        {o.l}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput label="উপরের সাদা ফ্ল্যাগ" value={p.hero.flag} placeholder="SE POWER IPS" onChange={(v) => setHero({ flag: v })} />
                <TextInput label="ছোট উপরের লেখা (eyebrow)" value={p.hero.eyebrow} onChange={(v) => setHero({ eyebrow: v })} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <ImageInput
                  label="ফ্ল্যাগের গোল লোগো (ঐচ্ছিক)"
                  kind="icon"
                  value={p.hero.flagImage}
                  onChange={(v) => setHero({ flagImage: v })}
                />
                <TextInput
                  label="ফ্ল্যাগে ক্লিক করলে লিংক (ঐচ্ছিক)"
                  value={p.hero.flagHref}
                  dir="ltr"
                  placeholder="https://seelectronicsbd.com/"
                  onChange={(v) => setHero({ flagHref: v.trim() })}
                />
              </div>
              <TextArea
                label="বড় শিরোনাম"
                value={p.hero.title}
                rows={2}
                hint="Enter দিলে নতুন লাইন"
                onChange={(v) => setHero({ title: v })}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput label="হাইলাইট শব্দ (খুব বড় করে)" value={p.hero.highlight} onChange={(v) => setHero({ highlight: v })} />
                <TextInput label="নিচের পিল" value={p.hero.pill} onChange={(v) => setHero({ pill: v })} />
              </div>
              <TextArea label="সাব-টাইটেল" value={p.hero.subtitle} rows={2} onChange={(v) => setHero({ subtitle: v })} />
              <ColorInput label="ব্যানারের ব্যাকগ্রাউন্ড রং" value={p.hero.bg} onChange={(v) => setHero({ bg: v })} />
              <ListEditor
                label="পাশের ছোট তালিকা"
                items={p.hero.sideItems}
                max={8}
                addLabel="তালিকায় যোগ করুন"
                make={() => ({ text: "", color: SIDE_COLORS[p.hero.sideItems.length % SIDE_COLORS.length], href: "" })}
                onChange={(sideItems) => setHero({ sideItems })}
                render={(it, setIt) => (
                  <div className="grid gap-2 sm:grid-cols-[1fr_90px_1fr]">
                    <TextInput label="লেখা" value={it.text} onChange={(v) => setIt({ ...it, text: v })} />
                    <ColorInput label="রং" value={it.color} onChange={(v) => setIt({ ...it, color: v })} />
                    <Field label="লিংক (ঐচ্ছিক)">
                      <input
                        className={inputCls}
                        dir="ltr"
                        list="site-page-anchors"
                        placeholder="#faq"
                        value={it.href}
                        onChange={(e) => setIt({ ...it, href: e.target.value.trim() })}
                      />
                    </Field>
                  </div>
                )}
              />
              <datalist id="site-page-anchors">
                {anchors.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </Panel>

            <Panel title="ডিজাইন ও রং (থিম)" subtitle="পুরো পেজের ডিজাইন ও রং">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <Field label="পেজের ডিজাইন" className="min-w-[240px] flex-1">
                  <select
                    className={inputCls}
                    value={p.theme.style}
                    onChange={(e) => set("theme", { ...p.theme, style: e.target.value as typeof p.theme.style })}
                  >
                    {THEME_STYLES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("সব রং আগের ডিফল্ট (নীল) রঙে ফিরিয়ে নেবেন?"))
                      set("theme", { ...defaultTheme(), style: p.theme.style });
                  }}
                  className="h-8 rounded-md border border-[#cdd8ec] bg-white px-3 text-xs font-bold text-[#3d4f72] inline-flex items-center gap-1"
                >
                  <RotateCcw size={13} /> ডিফল্ট রং
                </button>
              </div>
              {Array.from(new Set(THEME_LABELS.map((t) => t.group))).map((group) => (
                <div key={group}>
                  <p className="mb-2 text-xs font-bold text-[#0b3d91]">{group}</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {THEME_LABELS.filter((t) => t.group === group).map((t) => (
                      <ColorInput
                        key={t.key}
                        label={t.label}
                        value={p.theme[t.key]}
                        onChange={(v) => set("theme", { ...p.theme, [t.key]: v })}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </Panel>

            {/* Blocks */}
            <div className="mt-2 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1d2b4f]">পেজের সেকশন / ব্লক ({p.blocks.length})</h3>
            </div>
            <p className="rounded-md border border-[#dfe6f2] bg-[#f7f9fd] px-3 py-2 text-xs text-[#3d4f72]" dir="auto">
              <b>যেকোনো লেখার ঘরে</b> — {MARKUP_HINT}
              <span className="block text-[11px] text-[#7a86a1]">
                লিংক হিসেবে চলবে: https://… , /page/অন্য-পেজ , #সেকশন-আইডি , tel:01XXXXXXXXX , https://wa.me/8801XXXXXXXXX
              </span>
            </p>
            {p.blocks.length === 0 && (
              <p className="rounded-md border border-dashed border-[#cdd8ec] bg-[#f7f9fd] p-4 text-center text-sm text-[#5b6784]">
                এখনো কোনো ব্লক নেই — নিচ থেকে যোগ করুন।
              </p>
            )}
            {p.blocks.map((b, i) => (
              <BlockEditor
                key={b.id}
                block={b}
                index={i}
                total={p.blocks.length}
                onChange={(nb) => setBlocks((list) => list.map((x, k) => (k === i ? nb : x)))}
                onMove={(d) => moveBlock(i, d)}
                onRemove={() => setBlocks((list) => list.filter((_, k) => k !== i))}
                onDuplicate={() =>
                  setBlocks((list) => {
                    const copy = { ...structuredClone(list[i]), id: newBlock(list[i].type).id, anchor: "" } as SiteBlock;
                    return [...list.slice(0, i + 1), copy, ...list.slice(i + 1)];
                  })
                }
              />
            ))}
            <div className="flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-[#9fb3d9] bg-[#f7f9fd] p-3">
              <Field label="নতুন ব্লকের ধরন" className="min-w-[220px] flex-1">
                <select className={inputCls} value={addType} onChange={(e) => setAddType(e.target.value as SiteBlockType)}>
                  {BLOCK_TYPES.map((t) => (
                    <option key={t.type} value={t.type}>
                      {t.label} — {t.hint}
                    </option>
                  ))}
                </select>
              </Field>
              <button
                type="button"
                onClick={addBlock}
                className="h-10 rounded-md bg-[#0b3d91] px-4 text-sm font-bold text-white inline-flex items-center gap-1.5"
              >
                <Plus size={16} /> ব্লক যোগ করুন
              </button>
            </div>

            <Panel title="ফুটার (একদম নিচে)" subtitle={p.footer.title}>
              <TextInput label="বোল্ড লাইন" value={p.footer.title} onChange={(v) => setFooter({ title: v })} />
              <TextArea
                label="অন্যান্য লাইন (প্রতি লাইনে একটি)"
                hint={MARKUP_HINT}
                rows={3}
                value={p.footer.lines.join("\n")}
                onChange={(v) => setFooter({ lines: v.split("\n") })}
              />
              <TextArea label="ছোট লেখা (একদম নিচে)" rows={2} value={p.footer.note} onChange={(v) => setFooter({ note: v })} />
            </Panel>

            <div className="flex justify-end pb-8">
              <button
                type="button"
                disabled={saving}
                onClick={() => save()}
                className="h-11 rounded-md bg-[#0b3d91] px-6 text-sm font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} সংরক্ষণ করুন
              </button>
            </div>
          </div>

          {/* ---------------- Preview ---------------- */}
          <div className={`${showPreview ? "flex" : "hidden xl:flex"} flex-col gap-2 xl:sticky xl:top-16 xl:self-start`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#3d4f72]">লাইভ প্রিভিউ (সংরক্ষণের আগেই দেখুন)</span>
              <span className="flex gap-1">
                <button
                  type="button"
                  title="মোবাইল"
                  onClick={() => setPreviewMode("mobile")}
                  className={`size-8 rounded-md border inline-flex items-center justify-center ${previewMode === "mobile" ? "border-[#0b3d91] bg-[#eef3fb] text-[#0b3d91]" : "border-[#cdd8ec] text-[#5b6784]"}`}
                >
                  <Smartphone size={15} />
                </button>
                <button
                  type="button"
                  title="বড় স্ক্রিন"
                  onClick={() => setPreviewMode("desktop")}
                  className={`size-8 rounded-md border inline-flex items-center justify-center ${previewMode === "desktop" ? "border-[#0b3d91] bg-[#eef3fb] text-[#0b3d91]" : "border-[#cdd8ec] text-[#5b6784]"}`}
                >
                  <Monitor size={15} />
                </button>
              </span>
            </div>
            <div className="h-[calc(100vh-150px)] min-h-[560px] overflow-hidden rounded-xl border border-[#cdd8ec] bg-[#0b2350] shadow-sm">
              <iframe
                title="পেজ প্রিভিউ"
                sandbox="allow-same-origin"
                srcDoc={previewHtml}
                className="block bg-white"
                style={
                  previewMode === "mobile"
                    ? { width: "100%", height: "100%" }
                    : { width: 1000, height: `${100 / 0.42}%`, transform: "scale(0.42)", transformOrigin: "0 0" }
                }
              />
            </div>
          </div>
        </div>
      </div>
    </UploadTracker.Provider>
  );
}
