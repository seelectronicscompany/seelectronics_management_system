"use client";

import { uploadSitePageImage } from "@/actions/sitePageActions";
import { imageUrl } from "@/lib/site-pages/render";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { createContext, useContext, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "react-toastify";

// Small form kit for the Page Builder editor (same look as the App Store admin).

export const inputCls =
  "w-full h-10 rounded-md border border-[#cdd8ec] bg-white px-3 text-sm focus:border-[#0b3d91] focus:outline-none";
export const areaCls =
  "w-full rounded-md border border-[#cdd8ec] bg-white px-3 py-2 text-sm leading-relaxed focus:border-[#0b3d91] focus:outline-none";
export const labelCls = "text-xs font-semibold text-[#3d4f72]";
export const iconBtn =
  "size-8 shrink-0 rounded-md border border-[#cdd8ec] bg-white inline-flex items-center justify-center text-[#3d4f72] hover:bg-[#eef3fb] disabled:opacity-40";

/** Inline markup understood by every text field of the public renderer. */
export const MARKUP_HINT = "লিংক দিতে: [লেখা](https://...) · বোল্ড: **লেখা**";

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className={labelCls}>{label}</span>
      {children}
      {hint && <span className="text-[11px] text-[#7a86a1]">{hint}</span>}
    </label>
  );
}

export function TextInput({
  label,
  value,
  onChange,
  hint,
  placeholder,
  maxLength,
  className,
  dir,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  placeholder?: string;
  maxLength?: number;
  className?: string;
  dir?: "ltr";
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <input
        className={inputCls}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        dir={dir}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  hint,
  rows = 3,
  placeholder,
  maxLength,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  rows?: number;
  placeholder?: string;
  maxLength?: number;
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <textarea
        className={areaCls}
        rows={rows}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

/** Colour picker. `optional` = may be empty ("" -> theme default). */
export function ColorInput({
  label,
  value,
  onChange,
  optional,
  fallback = "#ffffff",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
  fallback?: string;
}) {
  const set = /^#[0-9a-f]{6}$/i.test(value);
  return (
    <div className="flex flex-col gap-1">
      <span className={labelCls}>{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={set ? value : fallback}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded border border-[#cdd8ec] bg-white p-0.5"
        />
        <span className="font-mono text-xs text-[#3d4f72]">{set ? value : optional ? "ডিফল্ট" : value}</span>
        {optional && set && (
          <button type="button" onClick={() => onChange("")} className="text-[11px] font-semibold text-red-600">
            মুছুন
          </button>
        )}
      </div>
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[#3d4f72]">
      <input type="checkbox" className="size-4 accent-[#0b3d91]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** window.location.origin after hydration ("" during SSR — avoids mismatches). */
export function useOrigin() {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}

// ------------------------------- Image upload ------------------------------

/** Lets the editor know about every key uploaded in this session (cleanup). */
export const UploadTracker = createContext<(key: string) => void>(() => {});

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel request body cap is 4.5 MB

/** Downscale in the browser first (keeps the upload under the request cap). */
async function shrinkImage(file: File, maxSide: number): Promise<File> {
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
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
    if (!blob || blob.type !== "image/webp") return file;
    if (scale === 1 && blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

/**
 * Image picker: upload (server-side, goes to R2 via a server action) or paste
 * an https link. Value = object key ("site-pages/…") or URL.
 */
export function ImageInput({
  label,
  value,
  onChange,
  kind = "photo",
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  kind?: "photo" | "icon";
  hint?: string;
}) {
  const track = useContext(UploadTracker);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const origin = useOrigin();
  const preview = origin ? imageUrl(value, origin) : "";
  const isKey = value.startsWith("site-pages/");

  const upload = async (file: File) => {
    if (!file.type.startsWith("image/")) return toast.error("শুধু ছবি আপলোড করা যাবে");
    setBusy(true);
    try {
      const slim = await shrinkImage(file, kind === "icon" ? 512 : 2000);
      if (slim.size > MAX_UPLOAD_BYTES) {
        toast.error("ছবিটি অনেক বড় (সর্বোচ্চ ৪ MB)। ছোট করে আবার দিন।");
        return;
      }
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("file", slim);
      const res = await uploadSitePageImage(fd);
      if (!res.success) {
        toast.error(res.message || "ছবি আপলোড করা যায়নি");
        return;
      }
      track(res.key);
      onChange(res.key);
      toast.success("ছবি আপলোড হয়েছে");
    } catch {
      toast.error("ছবি আপলোড করা যায়নি");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <span className={labelCls}>{label}</span>
      <div className="flex items-start gap-3">
        <div
          className={`${kind === "icon" ? "size-14" : "h-16 w-28"} shrink-0 overflow-hidden rounded-md border border-[#cdd8ec] bg-[#f3f6fb] flex items-center justify-center`}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={20} className="text-[#9aa6bf]" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="h-8 rounded-md bg-[#0b3d91] px-3 text-xs font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
              {busy ? "আপলোড হচ্ছে…" : value ? "ছবি বদলান" : "ছবি আপলোড"}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="h-8 rounded-md border border-red-200 bg-red-50 px-3 text-xs font-bold text-red-700 inline-flex items-center gap-1"
              >
                <X size={13} /> সরান
              </button>
            )}
          </div>
          <input
            className={`${inputCls} h-8 text-xs`}
            dir="ltr"
            placeholder="অথবা ছবির লিংক: https://…"
            value={isKey ? "" : value}
            onChange={(e) => onChange(e.target.value.trim())}
          />
          {isKey && <span className="text-[11px] text-emerald-700">আপলোড করা ছবি ব্যবহার হচ্ছে</span>}
          {hint && <span className="text-[11px] text-[#7a86a1]">{hint}</span>}
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
        }}
      />
    </div>
  );
}

// ------------------------------- Repeating list ----------------------------

/** Generic list editor: add / remove / move up / move down. */
export function ListEditor<T>({
  label,
  items,
  onChange,
  make,
  render,
  addLabel = "যোগ করুন",
  max = 30,
}: {
  label: string;
  items: T[];
  onChange: (items: T[]) => void;
  make: () => T;
  render: (item: T, set: (next: T) => void, index: number) => ReactNode;
  addLabel?: string;
  max?: number;
}) {
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="flex flex-col gap-2">
      <span className={labelCls}>
        {label} ({items.length})
      </span>
      {items.map((item, i) => (
        <div key={i} className="rounded-md border border-[#dfe6f2] bg-[#f9fbfe] p-2.5">
          <div className="mb-2 flex items-center gap-1.5">
            <span className="mr-auto text-[11px] font-bold text-[#5b6784]">#{i + 1}</span>
            <button type="button" title="উপরে" className={iconBtn} disabled={i === 0} onClick={() => move(i, -1)}>
              <ArrowUp size={14} />
            </button>
            <button
              type="button"
              title="নিচে"
              className={iconBtn}
              disabled={i === items.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={14} />
            </button>
            <button
              type="button"
              title="মুছুন"
              className={`${iconBtn} text-red-600`}
              onClick={() => onChange(items.filter((_, k) => k !== i))}
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {render(item, (next) => onChange(items.map((it, k) => (k === i ? next : it))), i)}
          </div>
        </div>
      ))}
      {items.length < max && (
        <button
          type="button"
          onClick={() => onChange([...items, make()])}
          className="h-9 self-start rounded-md border border-dashed border-[#9fb3d9] bg-white px-3 text-xs font-bold text-[#0b3d91] inline-flex items-center gap-1.5"
        >
          <Plus size={14} /> {addLabel}
        </button>
      )}
    </div>
  );
}

/** Collapsible editor section. */
export function Panel({
  title,
  subtitle,
  defaultOpen,
  children,
  right,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: ReactNode;
  right?: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group rounded-lg border border-[#dfe6f2] bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="text-[#0b3d91] transition-transform group-open:rotate-90">▸</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-[#1d2b4f]">{title}</span>
          {subtitle && <span className="block truncate text-xs text-[#5b6784]">{subtitle}</span>}
        </span>
        {right}
      </summary>
      <div className="flex flex-col gap-3 border-t border-[#eef2f8] px-4 py-4">{children}</div>
    </details>
  );
}
