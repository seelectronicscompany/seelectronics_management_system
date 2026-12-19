"use client";

import {
  deleteStoreApp,
  discardStoreAppUploads,
  getStoreApkUploadUrl,
  saveStoreApp,
  setStoreAppPublished,
  setStoreAppSortOrder,
  uploadStoreAppImage,
  type StoreAppAdmin,
} from "@/actions/storeAppActions";
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Save,
  Smartphone,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import StoreAppIcon from "./StoreAppIcon";

const MAX_SCREENSHOTS = 6;
const MAX_APK_BYTES = 500 * 1024 * 1024;
// A Vercel Server Action request is capped at 4.5 MB; images are downscaled in
// the browser first and anything still larger is rejected with a clear message.
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

type Shot = { key: string; url: string | null };

type FormState = {
  id: string | null;
  name: string;
  slug: string;
  slugTouched: boolean;
  tagline: string;
  description: string;
  category: string;
  iconKey: string | null;
  iconUrl: string | null;
  screenshots: Shot[];
  version: string;
  sizeLabel: string;
  packageName: string;
  apkKey: string | null;
  apkUrl: string;
  whatsNew: string;
  minAndroid: string;
  isPublished: boolean;
  sortOrder: string;
};

const slugify = (v: string) =>
  v
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);

const formatSize = (bytes: number) => {
  const mb = bytes / (1024 * 1024);
  if (mb >= 100) return `${Math.round(mb)} MB`;
  if (mb >= 1) return `${mb.toFixed(1).replace(/\.0$/, "")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const apkFileLabel = (key: string | null) =>
  key ? key.replace(/^store-apps\/[0-9a-f-]{36}-/i, "").replace(/^store-apps\//, "") : "";

const emptyForm = (sortOrder: number): FormState => ({
  id: null,
  name: "",
  slug: "",
  slugTouched: false,
  tagline: "",
  description: "",
  category: "",
  iconKey: null,
  iconUrl: null,
  screenshots: [],
  version: "",
  sizeLabel: "",
  packageName: "",
  apkKey: null,
  apkUrl: "",
  whatsNew: "",
  minAndroid: "",
  isPublished: true,
  sortOrder: String(sortOrder),
});

const toForm = (a: StoreAppAdmin): FormState => ({
  id: a.id,
  name: a.name,
  slug: a.slug,
  slugTouched: true,
  tagline: a.tagline ?? "",
  description: a.description ?? "",
  category: a.category ?? "",
  iconKey: a.iconKey,
  iconUrl: a.iconUrl,
  screenshots: a.screenshots,
  version: a.version ?? "",
  sizeLabel: a.sizeLabel ?? "",
  packageName: a.packageName ?? "",
  apkKey: a.apkKey,
  apkUrl: a.apkUrl ?? "",
  whatsNew: a.whatsNew ?? "",
  minAndroid: a.minAndroid ?? "",
  isPublished: a.isPublished,
  sortOrder: String(a.sortOrder),
});

const sortApps = (list: StoreAppAdmin[]) =>
  [...list].sort(
    (a, b) => a.sortOrder - b.sortOrder || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

/** Downscale an image in the browser (WebP keeps icon transparency). Falls back to the original file. */
async function shrinkImage(file: File, maxSide: number, quality: number): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (!blob || blob.type !== "image/webp") return file;
    if (scale === 1 && blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

export default function StoreAppManager({
  initialApps,
  loadError,
  publicBaseUrl,
}: {
  initialApps: StoreAppAdmin[];
  loadError: string | null;
  publicBaseUrl: string;
}) {
  const [apps, setApps] = useState<StoreAppAdmin[]>(() => sortApps(initialApps));
  const [form, setForm] = useState<FormState | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const root = (publicBaseUrl || "").replace(/\/+$/, "");
  const publicLink = (slug: string) =>
    `${root || (typeof window !== "undefined" ? window.location.origin : "")}/app-store/${slug}`;

  const totalDownloads = apps.reduce((n, a) => n + (a.downloads || 0), 0);

  const startCreate = () => setForm(emptyForm(apps.reduce((m, a) => Math.max(m, a.sortOrder), 0) + 1));

  const togglePublished = async (app: StoreAppAdmin) => {
    setBusyId(app.id);
    try {
      const res = await setStoreAppPublished(app.id, !app.isPublished);
      if (res.success) {
        setApps((list) => list.map((a) => (a.id === app.id ? { ...a, isPublished: res.isPublished } : a)));
        toast.success(res.message);
      } else toast.error(res.message || "পরিবর্তন করা যায়নি");
    } catch {
      toast.error("পরিবর্তন করা যায়নি");
    } finally {
      setBusyId(null);
    }
  };

  const saveSortOrder = async (app: StoreAppAdmin, raw: string) => {
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n) || n === app.sortOrder) return;
    try {
      const res = await setStoreAppSortOrder(app.id, n);
      if (res.success) {
        setApps((list) => sortApps(list.map((a) => (a.id === app.id ? { ...a, sortOrder: res.sortOrder } : a))));
        toast.success("ক্রম পরিবর্তন হয়েছে");
      } else toast.error(res.message || "ক্রম পরিবর্তন করা যায়নি");
    } catch {
      toast.error("ক্রম পরিবর্তন করা যায়নি");
    }
  };

  const remove = async (app: StoreAppAdmin) => {
    if (
      !confirm(
        `“${app.name}” অ্যাপটি স্থায়ীভাবে মুছে ফেলা হবে (আইকন, স্ক্রিনশট ও APK ফাইলসহ)। এটি আর ফেরত আনা যাবে না। নিশ্চিত?`,
      )
    )
      return;
    setBusyId(app.id);
    try {
      const res = await deleteStoreApp(app.id);
      if (res.success) {
        setApps((list) => list.filter((a) => a.id !== app.id));
        toast.success(res.message);
      } else toast.error(res.message || "মুছে ফেলা যায়নি");
    } catch {
      toast.error("মুছে ফেলা যায়নি");
    } finally {
      setBusyId(null);
    }
  };

  const copyLink = (slug: string) => {
    navigator.clipboard?.writeText(publicLink(slug)).then(
      () => toast.success("লিংক কপি হয়েছে"),
      () => toast.error("কপি করা যায়নি"),
    );
  };

  if (form) {
    return (
      <StoreAppForm
        key={form.id ?? "new"}
        initial={form}
        onClose={() => setForm(null)}
        onSaved={(saved) => {
          setApps((list) =>
            sortApps(list.some((a) => a.id === saved.id) ? list.map((a) => (a.id === saved.id ? saved : a)) : [...list, saved]),
          );
          setForm(null);
        }}
      />
    );
  }

  return (
    <div className="flex-1 overflow-y-auto flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b">
        <div>
          <h2 className="text-xl font-bold inline-flex items-center gap-2">
            <Smartphone size={22} className="text-[#0b3d91]" /> অ্যাপ স্টোর ম্যানেজমেন্ট
          </h2>
          <p className="text-xs text-[#5b6784] mt-0.5">
            মোট {apps.length}টি অ্যাপ · মোট ডাউনলোড {totalDownloads.toLocaleString("en-US")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/app-store"
            target="_blank"
            rel="noreferrer"
            className="h-10 px-3 rounded-md border border-[#cdd8ec] bg-white text-[#0b3d91] text-sm font-bold inline-flex items-center gap-1.5"
          >
            <ExternalLink size={15} /> স্টোর দেখুন
          </a>
          <button
            type="button"
            onClick={startCreate}
            className="h-10 px-4 rounded-md bg-[#0b3d91] text-white text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#1b5fd0]"
          >
            <Plus size={16} /> নতুন অ্যাপ
          </button>
        </div>
      </div>

      {loadError && (
        <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{loadError}</p>
      )}

      {apps.length === 0 && !loadError ? (
        <div className="rounded-md border border-dashed border-[#cdd8ec] bg-[#f7f9fd] p-8 text-center">
          <p className="text-sm font-semibold text-[#3d4f72]">এখনো কোনো অ্যাপ যুক্ত করা হয়নি।</p>
          <button
            type="button"
            onClick={startCreate}
            className="mt-3 h-10 px-4 rounded-md bg-[#0b3d91] text-white text-sm font-bold inline-flex items-center gap-1.5"
          >
            <Plus size={16} /> প্রথম অ্যাপ যুক্ত করুন
          </button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {apps.map((app) => {
            const busy = busyId === app.id;
            const noFile = !app.apkKey && !app.apkUrl;
            return (
              <li
                key={app.id}
                className="rounded-md border border-[#dfe6f2] bg-white p-3 flex flex-col md:flex-row md:items-center gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <StoreAppIcon url={app.iconUrl} name={app.name} className="size-14 text-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-[15px] truncate">{app.name}</span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          app.isPublished ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {app.isPublished ? "প্রকাশিত" : "লুকানো"}
                      </span>
                      {noFile && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-700">
                          APK নেই
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5b6784] truncate">/app-store/{app.slug}</p>
                    <p className="text-xs text-[#3d4f72] mt-0.5 inline-flex items-center gap-x-2 flex-wrap">
                      <span>ভার্সন: {app.version || "—"}</span>
                      <span>সাইজ: {app.sizeLabel || "—"}</span>
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Download size={12} /> {app.downloads.toLocaleString("en-US")}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <label className="inline-flex items-center gap-1 text-xs font-semibold text-[#3d4f72]">
                    ক্রম
                    <input
                      type="number"
                      defaultValue={app.sortOrder}
                      key={`${app.id}-${app.sortOrder}`}
                      onBlur={(e) => saveSortOrder(app, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                      }}
                      className="w-16 h-9 rounded-md border border-[#cdd8ec] px-2 text-sm font-semibold focus:border-[#0b3d91] focus:outline-none"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => togglePublished(app)}
                    className="h-9 px-3 rounded-md border border-[#cdd8ec] bg-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : app.isPublished ? (
                      <EyeOff size={14} />
                    ) : (
                      <Eye size={14} />
                    )}
                    {app.isPublished ? "লুকান" : "প্রকাশ করুন"}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyLink(app.slug)}
                    title="পাবলিক লিংক কপি করুন"
                    className="h-9 px-3 rounded-md border border-[#cdd8ec] bg-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Copy size={14} /> লিংক
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm(toForm(app))}
                    className="h-9 px-3 rounded-md bg-[#eef3fb] border border-[#cdd8ec] text-[#0b3d91] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Pencil size={14} /> এডিট
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(app)}
                    className="h-9 px-3 rounded-md bg-red-50 border border-red-200 text-red-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <Trash2 size={14} /> মুছুন
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Create / edit form
// ---------------------------------------------------------------------------

function StoreAppForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: FormState;
  onClose: () => void;
  onSaved: (app: StoreAppAdmin) => void;
}) {
  const [f, setF] = useState<FormState>(initial);
  const [saving, setSaving] = useState(false);
  const [iconUploading, setIconUploading] = useState(false);
  const [shotsUploading, setShotsUploading] = useState(false);
  const [apkProgress, setApkProgress] = useState<number | null>(null);
  const [apkJustUploaded, setApkJustUploaded] = useState<string | null>(null);

  // Every object uploaded during this form session. After a save or a cancel
  // the server deletes those that ended up attached to no app.
  const sessionKeys = useRef<string[]>([]);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  useEffect(() => () => xhrRef.current?.abort(), []);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setF((p) => ({ ...p, [key]: value }));

  const uploadingApk = apkProgress !== null;
  const busy = saving || iconUploading || shotsUploading || uploadingApk;

  const cleanupSessionUploads = () => {
    const keys = sessionKeys.current;
    sessionKeys.current = [];
    if (keys.length) discardStoreAppUploads(keys).catch(() => {});
  };

  const close = () => {
    if (uploadingApk && !confirm("APK আপলোড চলছে। বাতিল করে বের হবেন?")) return;
    xhrRef.current?.abort();
    cleanupSessionUploads();
    onClose();
  };

  const uploadImage = async (file: File, kind: "icon" | "screenshot") => {
    if (!file.type.startsWith("image/")) {
      toast.error("শুধু ছবি আপলোড করা যাবে");
      return null;
    }
    const slim = await shrinkImage(file, kind === "icon" ? 512 : 1600, kind === "icon" ? 0.92 : 0.82);
    if (slim.size > MAX_IMAGE_BYTES) {
      toast.error("ছবিটি অনেক বড় (সর্বোচ্চ ৪ MB)। ছোট করে আবার দিন।");
      return null;
    }
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("file", slim);
    try {
      const res = await uploadStoreAppImage(fd);
      if (!res.success) {
        toast.error(res.message || "ছবি আপলোড করা যায়নি");
        return null;
      }
      sessionKeys.current.push(res.key);
      return { key: res.key, url: res.url };
    } catch {
      toast.error("ছবি আপলোড করা যায়নি");
      return null;
    }
  };

  const onIcon = async (file: File) => {
    setIconUploading(true);
    const up = await uploadImage(file, "icon");
    setIconUploading(false);
    if (up) setF((p) => ({ ...p, iconKey: up.key, iconUrl: up.url }));
  };

  const onScreenshots = async (files: File[]) => {
    const room = MAX_SCREENSHOTS - f.screenshots.length;
    if (room <= 0) return toast.error(`সর্বোচ্চ ${MAX_SCREENSHOTS}টি স্ক্রিনশট দেওয়া যাবে`);
    if (files.length > room) toast.info(`সর্বোচ্চ ${MAX_SCREENSHOTS}টি — প্রথম ${room}টি নেওয়া হলো`);
    setShotsUploading(true);
    for (const file of files.slice(0, room)) {
      const up = await uploadImage(file, "screenshot");
      if (up) setF((p) => ({ ...p, screenshots: [...p.screenshots, up].slice(0, MAX_SCREENSHOTS) }));
    }
    setShotsUploading(false);
  };

  const moveShot = (index: number, dir: -1 | 1) =>
    setF((p) => {
      const next = [...p.screenshots];
      const to = index + dir;
      if (to < 0 || to >= next.length) return p;
      [next[index], next[to]] = [next[to], next[index]];
      return { ...p, screenshots: next };
    });

  const onApk = async (file: File) => {
    if (!/\.apk$/i.test(file.name)) return toast.error("শুধু .apk ফাইল আপলোড করা যাবে");
    if (file.size > MAX_APK_BYTES) return toast.error("APK সর্বোচ্চ ৫০০ MB হতে পারবে");

    setApkProgress(0);
    try {
      const res = await getStoreApkUploadUrl(file.name, file.size);
      if (!res.success) {
        toast.error(res.message || "আপলোড লিংক তৈরি করা যায়নি");
        return;
      }

      // Straight to the bucket (presigned PUT): the file never passes through
      // the server, so the 4.5 MB function limit does not apply.
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhrRef.current = xhr;
        xhr.open("PUT", res.url);
        xhr.setRequestHeader("Content-Type", res.contentType);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) setApkProgress(Math.min(99, Math.round((e.loaded / e.total) * 100)));
        };
        xhr.onload = () =>
          xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`));
        xhr.onerror = () => reject(new Error("network"));
        xhr.onabort = () => reject(new Error("aborted"));
        xhr.send(file);
      });

      sessionKeys.current.push(res.key);
      setF((p) => ({ ...p, apkKey: res.key, sizeLabel: formatSize(file.size) }));
      setApkJustUploaded(file.name);
      toast.success("APK আপলোড হয়েছে — এখন “সংরক্ষণ করুন” চাপুন");
    } catch (e) {
      if ((e as Error)?.message !== "aborted") {
        console.error("apk upload failed:", e);
        toast.error("APK আপলোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।");
      }
    } finally {
      xhrRef.current = null;
      setApkProgress(null);
    }
  };

  const submit = async () => {
    if (busy) return;
    if (!f.name.trim()) return toast.error("অ্যাপের নাম দিন");
    const slug = slugify(f.slug) || slugify(f.name);
    if (!slug) return toast.error("লিংক (slug) ইংরেজি অক্ষর/সংখ্যা দিয়ে লিখুন, যেমন: se-customer");
    if (f.apkUrl.trim() && !/^https?:\/\/\S+$/i.test(f.apkUrl.trim()))
      return toast.error("ডাউনলোড লিংক সঠিক নয় (https:// দিয়ে শুরু হতে হবে)");
    if (f.isPublished && !f.apkKey && !f.apkUrl.trim())
      return toast.error("প্রকাশ করতে APK ফাইল আপলোড করুন অথবা ডাউনলোড লিংক দিন");

    setSaving(true);
    try {
      const res = await saveStoreApp({
        id: f.id,
        name: f.name,
        slug,
        tagline: f.tagline,
        description: f.description,
        category: f.category,
        iconKey: f.iconKey,
        screenshotKeys: f.screenshots.map((s) => s.key),
        version: f.version,
        sizeLabel: f.sizeLabel,
        packageName: f.packageName,
        apkKey: f.apkKey,
        apkUrl: f.apkUrl,
        whatsNew: f.whatsNew,
        minAndroid: f.minAndroid,
        isPublished: f.isPublished,
        sortOrder: Number(f.sortOrder) || 0,
      });
      if (res.success) {
        toast.success(res.message);
        cleanupSessionUploads();
        onSaved(res.data);
      } else toast.error(res.message || "সংরক্ষণ করা যায়নি");
    } catch (e) {
      console.error("saveStoreApp failed:", e);
      toast.error("সংরক্ষণ করা যায়নি, আবার চেষ্টা করুন");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm font-medium text-[#16213a] focus:border-[#0b3d91] focus:outline-none";
  const areaCls =
    "w-full rounded-md border border-[#cdd8ec] bg-white px-3 py-2 text-sm font-medium text-[#16213a] focus:border-[#0b3d91] focus:outline-none";

  return (
    <div className="flex-1 overflow-y-auto flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 pb-3 border-b">
        <h2 className="text-xl font-bold inline-flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={close}
            aria-label="ফিরে যান"
            className="size-9 shrink-0 rounded-md border border-[#cdd8ec] bg-white inline-flex items-center justify-center text-[#0b3d91]"
          >
            <ArrowLeft size={18} />
          </button>
          <span className="truncate">{f.id ? "অ্যাপ এডিট করুন" : "নতুন অ্যাপ যুক্ত করুন"}</span>
        </h2>
        <SaveButton saving={saving} disabled={busy} onClick={submit} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Basic info */}
        <Section title="মূল তথ্য">
          <Field label="অ্যাপের নাম *">
            <input
              value={f.name}
              maxLength={150}
              onChange={(e) => {
                const name = e.target.value;
                setF((p) => ({ ...p, name, slug: p.slugTouched ? p.slug : slugify(name) }));
              }}
              placeholder="যেমন: SE Customer"
              className={inputCls}
            />
          </Field>
          <Field
            label="লিংক (slug) *"
            hint={`ঠিকানা হবে: /app-store/${slugify(f.slug) || "..."} — শুধু ইংরেজি ছোট অক্ষর, সংখ্যা ও হাইফেন`}
          >
            <input
              value={f.slug}
              maxLength={120}
              onChange={(e) => setF((p) => ({ ...p, slug: e.target.value, slugTouched: true }))}
              onBlur={() => setF((p) => ({ ...p, slug: slugify(p.slug), slugTouched: !!slugify(p.slug) }))}
              placeholder="se-customer"
              className={inputCls}
              autoCapitalize="none"
              spellCheck={false}
            />
          </Field>
          <Field label="সংক্ষিপ্ত পরিচিতি (tagline)">
            <input
              value={f.tagline}
              maxLength={250}
              onChange={(e) => set("tagline", e.target.value)}
              placeholder="এক লাইনে অ্যাপটি কী কাজের"
              className={inputCls}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ক্যাটাগরি">
              <input
                value={f.category}
                maxLength={60}
                onChange={(e) => set("category", e.target.value)}
                placeholder="যেমন: গ্রাহক / স্টাফ"
                className={inputCls}
              />
            </Field>
            <Field label="ক্রম (ছোট সংখ্যা আগে)">
              <input
                type="number"
                value={f.sortOrder}
                onChange={(e) => set("sortOrder", e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>
          <Field label="বিস্তারিত বর্ণনা">
            <textarea
              value={f.description}
              rows={6}
              onChange={(e) => set("description", e.target.value)}
              placeholder="অ্যাপের ফিচার ও সুবিধা লিখুন (নতুন লাইন যেমন দেবেন তেমনই দেখাবে)"
              className={areaCls}
            />
          </Field>
          <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer select-none">
            <input
              type="checkbox"
              checked={f.isPublished}
              onChange={(e) => set("isPublished", e.target.checked)}
              className="size-4 accent-[#0b3d91]"
            />
            স্টোরে প্রকাশ করুন (গ্রাহকরা দেখতে পাবে)
          </label>
        </Section>

        <div className="flex flex-col gap-4">
          {/* APK */}
          <Section title="APK ফাইল / ডাউনলোড লিংক">
            <p className="text-xs text-[#5b6784] -mt-1">
              APK ফাইল আপলোড করুন <b>অথবা</b> বাইরের ডাউনলোড লিংক দিন — যেকোনো একটি দিলেই হবে। দুটোই থাকলে লিংকটি
              ব্যবহার হবে।
            </p>

            {f.apkKey && !uploadingApk && (
              <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm">
                <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                <span className="min-w-0 flex-1 truncate font-semibold text-emerald-800">
                  {apkJustUploaded || apkFileLabel(f.apkKey)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setApkJustUploaded(null);
                    set("apkKey", null);
                  }}
                  className="shrink-0 text-xs font-bold text-red-700 inline-flex items-center gap-1"
                >
                  <X size={14} /> সরান
                </button>
              </div>
            )}

            {uploadingApk ? (
              <div className="rounded-md border border-[#cdd8ec] bg-[#f7f9fd] p-3">
                <div className="flex items-center justify-between text-xs font-bold text-[#0b3d91] mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="size-3.5 animate-spin" /> APK আপলোড হচ্ছে...
                  </span>
                  <span>{apkProgress}%</span>
                </div>
                <div
                  className="h-2.5 w-full rounded-md bg-[#dfe6f2] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={apkProgress ?? 0}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full bg-[#1b5fd0] transition-[width] duration-200"
                    style={{ width: `${apkProgress}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] text-[#5b6784]">আপলোড শেষ না হওয়া পর্যন্ত এই পেজ বন্ধ করবেন না।</p>
                  <button
                    type="button"
                    onClick={() => xhrRef.current?.abort()}
                    className="text-xs font-bold text-red-700"
                  >
                    বাতিল
                  </button>
                </div>
              </div>
            ) : (
              <label className="self-start h-10 px-4 rounded-md bg-[#eef3fb] border border-[#cdd8ec] text-[#0b3d91] text-sm font-bold inline-flex items-center gap-2 cursor-pointer hover:bg-[#e3ecfa]">
                <Upload size={15} />
                {f.apkKey ? "অন্য APK আপলোড করুন" : "APK ফাইল আপলোড করুন"}
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) onApk(file);
                  }}
                />
              </label>
            )}

            <Field label="অথবা বাইরের ডাউনলোড লিংক" hint="যেমন GitHub release-এর .apk লিংক">
              <input
                value={f.apkUrl}
                onChange={(e) => set("apkUrl", e.target.value)}
                placeholder="https://..."
                className={inputCls}
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="ভার্সন">
                <input
                  value={f.version}
                  maxLength={40}
                  onChange={(e) => set("version", e.target.value)}
                  placeholder="1.0.0"
                  className={inputCls}
                />
              </Field>
              <Field label="সাইজ" hint="APK আপলোড করলে নিজে থেকেই বসবে">
                <input
                  value={f.sizeLabel}
                  maxLength={30}
                  onChange={(e) => set("sizeLabel", e.target.value)}
                  placeholder="24 MB"
                  className={inputCls}
                />
              </Field>
              <Field label="ন্যূনতম অ্যান্ড্রয়েড">
                <input
                  value={f.minAndroid}
                  maxLength={30}
                  onChange={(e) => set("minAndroid", e.target.value)}
                  placeholder="6.0+"
                  className={inputCls}
                />
              </Field>
              <Field label="প্যাকেজ নাম">
                <input
                  value={f.packageName}
                  maxLength={150}
                  onChange={(e) => set("packageName", e.target.value)}
                  placeholder="com.seelectronics.app"
                  className={inputCls}
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </Field>
            </div>
            <Field label="নতুন কী আছে (What's new)">
              <textarea
                value={f.whatsNew}
                rows={3}
                onChange={(e) => set("whatsNew", e.target.value)}
                placeholder="এই ভার্সনে যা নতুন / ঠিক করা হয়েছে"
                className={areaCls}
              />
            </Field>
          </Section>

          {/* Images */}
          <Section title="আইকন ও স্ক্রিনশট">
            <div className="flex items-center gap-3">
              <StoreAppIcon url={f.iconUrl} name={f.name || "S"} className="size-20 text-3xl" />
              <div className="flex flex-col gap-1.5">
                <ImageUploadButton
                  loading={iconUploading}
                  label={f.iconKey ? "আইকন পরিবর্তন করুন" : "আইকন আপলোড করুন"}
                  onFiles={(files) => onIcon(files[0])}
                />
                {f.iconKey && (
                  <button
                    type="button"
                    onClick={() => setF((p) => ({ ...p, iconKey: null, iconUrl: null }))}
                    className="self-start text-xs font-bold text-red-700 inline-flex items-center gap-1"
                  >
                    <X size={14} /> আইকন সরান
                  </button>
                )}
                <p className="text-[11px] text-[#5b6784]">বর্গাকার ছবি (৫১২×৫১২) সবচেয়ে ভালো দেখায়</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[#3d4f72] mb-1.5">
                স্ক্রিনশট ({f.screenshots.length}/{MAX_SCREENSHOTS})
              </p>
              {f.screenshots.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-2 mb-2">
                  {f.screenshots.map((s, i) => (
                    <div key={s.key} className="shrink-0 w-24">
                      <div className="relative h-40 w-24 overflow-hidden rounded-md border border-[#dfe6f2] bg-[#f7f9fd]">
                        {s.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={s.url} alt={`স্ক্রিনশট ${i + 1}`} className="h-full w-full object-cover" />
                        ) : null}
                        <button
                          type="button"
                          aria-label="স্ক্রিনশট সরান"
                          onClick={() =>
                            setF((p) => ({ ...p, screenshots: p.screenshots.filter((x) => x.key !== s.key) }))
                          }
                          className="absolute right-1 top-1 size-6 rounded-md bg-red-600 text-white inline-flex items-center justify-center"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs font-bold text-[#0b3d91]">
                        <button type="button" disabled={i === 0} onClick={() => moveShot(i, -1)} className="px-1.5 disabled:opacity-30" aria-label="আগে নিন">
                          ‹
                        </button>
                        <span className="text-[#5b6784]">{i + 1}</span>
                        <button
                          type="button"
                          disabled={i === f.screenshots.length - 1}
                          onClick={() => moveShot(i, 1)}
                          className="px-1.5 disabled:opacity-30"
                          aria-label="পরে নিন"
                        >
                          ›
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {f.screenshots.length < MAX_SCREENSHOTS && (
                <ImageUploadButton
                  loading={shotsUploading}
                  label="স্ক্রিনশট যুক্ত করুন"
                  multiple
                  onFiles={onScreenshots}
                />
              )}
            </div>
          </Section>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pb-2">
        <button
          type="button"
          onClick={close}
          className="h-10 px-4 rounded-md border border-[#cdd8ec] bg-white text-sm font-bold text-[#3d4f72]"
        >
          বাতিল
        </button>
        <SaveButton saving={saving} disabled={busy} onClick={submit} />
      </div>
    </div>
  );
}

function SaveButton({ saving, disabled, onClick }: { saving: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-10 px-4 shrink-0 rounded-md bg-[#0b3d91] text-white text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#1b5fd0] disabled:opacity-60"
    >
      {saving ? <Loader2 className="size-4 animate-spin" /> : <Save size={16} />}
      {saving ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-[#dfe6f2] bg-white p-3 flex flex-col gap-3">
      <h3 className="text-sm font-bold text-[#0b3d91]">{title}</h3>
      {children}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-bold text-[#3d4f72]">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-[#5b6784]">{hint}</span>}
    </label>
  );
}

function ImageUploadButton({
  loading,
  label,
  multiple = false,
  onFiles,
}: {
  loading: boolean;
  label: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}) {
  return (
    <label className="self-start h-10 px-4 rounded-md bg-[#eef3fb] border border-[#cdd8ec] text-[#0b3d91] text-sm font-bold inline-flex items-center gap-2 cursor-pointer hover:bg-[#e3ecfa]">
      {loading ? <Loader2 className="size-4 animate-spin" /> : <Upload size={15} />}
      {loading ? "আপলোড হচ্ছে..." : label}
      <input
        type="file"
        accept="image/*"
        multiple={multiple}
        className="hidden"
        disabled={loading}
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
}
