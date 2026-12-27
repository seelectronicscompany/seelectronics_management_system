"use client";

import { BLOCK_TYPES, newProductItem, type BlockOf, type SiteAction, type SiteBlock } from "@/lib/site-pages/types";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Trash2 } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { ColorInput, iconBtn, ImageInput, ListEditor, MARKUP_HINT, Panel, TextArea, TextInput } from "./fields";

const selectCls = "h-8 rounded-md border border-[#cdd8ec] bg-white px-2 text-xs";
const selectLabelCls = "inline-flex items-center gap-2 text-xs font-semibold text-[#3d4f72]";

/** Call / WhatsApp / link buttons shown under a block. */
function ActionsEditor({ items, onChange }: { items: SiteAction[]; onChange: (items: SiteAction[]) => void }) {
  return (
    <ListEditor
      label="বাটন (ঐচ্ছিক) — কল / হোয়াটসঅ্যাপ / লিংক"
      items={items}
      max={6}
      addLabel="বাটন যোগ করুন"
      make={(): SiteAction => ({ label: "কল করুন", href: "", style: "call" })}
      onChange={onChange}
      render={(it, setIt) => (
        <div className="grid gap-2 sm:grid-cols-[150px_1fr_1fr]">
          <label className="flex flex-col gap-1 text-xs font-semibold text-[#3d4f72]">
            ধরন
            <select
              className="h-10 rounded-md border border-[#cdd8ec] bg-white px-2 text-sm"
              value={it.style}
              onChange={(e) => setIt({ ...it, style: e.target.value as SiteAction["style"] })}
            >
              <option value="call">📞 কল</option>
              <option value="whatsapp">হোয়াটসঅ্যাপ</option>
              <option value="link">লিংক</option>
            </select>
          </label>
          <TextInput label="বাটনের লেখা" value={it.label} maxLength={80} onChange={(v) => setIt({ ...it, label: v })} />
          <TextInput
            label={it.style === "link" ? "লিংক" : "ফোন নম্বর (বা লিংক)"}
            value={it.href}
            dir="ltr"
            placeholder={it.style === "link" ? "/page/warranty বা https://…" : it.style === "whatsapp" ? "8801322247773" : "01322247774"}
            onChange={(v) => setIt({ ...it, href: v.trim() })}
          />
        </div>
      )}
    />
  );
}

const typeLabel = (t: SiteBlock["type"]) => BLOCK_TYPES.find((b) => b.type === t)?.label ?? t;

/** Buttons inside <summary> must not toggle the panel. */
const stop = (fn: () => void) => (e: MouseEvent) => {
  e.preventDefault();
  e.stopPropagation();
  fn();
};

export default function BlockEditor({
  block,
  index,
  total,
  onChange,
  onMove,
  onRemove,
  onDuplicate,
}: {
  block: SiteBlock;
  index: number;
  total: number;
  onChange: (b: SiteBlock) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  onDuplicate: () => void;
}) {
  const set = (patch: Partial<SiteBlock>) => onChange({ ...block, ...patch } as SiteBlock);

  const actions = (
    <span className="flex items-center gap-1">
      <button type="button" title="উপরে নিন" className={iconBtn} disabled={index === 0} onClick={stop(() => onMove(-1))}>
        <ArrowUp size={14} />
      </button>
      <button
        type="button"
        title="নিচে নিন"
        className={iconBtn}
        disabled={index === total - 1}
        onClick={stop(() => onMove(1))}
      >
        <ArrowDown size={14} />
      </button>
      <button
        type="button"
        title={block.hidden ? "দেখান" : "লুকান"}
        className={iconBtn}
        onClick={stop(() => set({ hidden: !block.hidden }))}
      >
        {block.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
      </button>
      <button type="button" title="কপি করুন" className={iconBtn} onClick={stop(onDuplicate)}>
        <Copy size={14} />
      </button>
      <button
        type="button"
        title="মুছুন"
        className={`${iconBtn} text-red-600`}
        onClick={stop(() => {
          if (confirm(`“${block.heading || typeLabel(block.type)}” ব্লকটি মুছে ফেলবেন?`)) onRemove();
        })}
      >
        <Trash2 size={14} />
      </button>
    </span>
  );

  return (
    <Panel
      title={`${index + 1}. ${typeLabel(block.type)}${block.hidden ? " (লুকানো)" : ""}`}
      subtitle={block.heading || block.kicker || undefined}
      right={actions}
    >
      <div className={`grid gap-3 sm:grid-cols-2 ${block.type === "links" ? "hidden" : ""}`}>
        <TextInput label="শিরোনাম" value={block.heading} onChange={(v) => set({ heading: v })} maxLength={200} />
        {block.type !== "warning" && block.type !== "contact" && (
          <TextInput
            label="ছোট লেবেল (ডানে)"
            value={block.kicker}
            onChange={(v) => set({ kicker: v })}
            placeholder="01 / OVERVIEW"
            hint="“নোটিশ” ডিজাইনে শিরোনামের আগে নম্বর-বক্স হিসেবে দেখায় (যেমন: ১)"
            maxLength={60}
          />
        )}
      </div>

      <TypeFields block={block} set={set} />

      <details className="rounded-md border border-[#eef2f8] bg-[#fafcff] px-3 py-2">
        <summary className="cursor-pointer text-xs font-bold text-[#3d4f72]">রং ও লিংক (ঐচ্ছিক)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <ColorInput label="ব্যাকগ্রাউন্ড রং" value={block.bg} optional onChange={(v) => set({ bg: v })} />
          <ColorInput
            label="লেখার রং"
            value={block.color}
            optional
            fallback="#173329"
            onChange={(v) => set({ color: v })}
          />
          <TextInput
            label="সেকশন আইডি (#লিংক)"
            value={block.anchor}
            dir="ltr"
            placeholder="faq"
            hint="হিরোর পাশের তালিকা থেকে #faq দিয়ে এখানে আনা যাবে"
            onChange={(v) => set({ anchor: v.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
          />
        </div>
        <label className={`${selectLabelCls} mt-3`}>
          উপরে-নিচে ফাঁকা জায়গা:
          <select
            className={selectCls}
            value={block.gap}
            onChange={(e) => set({ gap: e.target.value as SiteBlock["gap"] })}
          >
            <option value="normal">স্বাভাবিক</option>
            <option value="join">উপরের ব্লকের সাথে জুড়ে দিন</option>
            <option value="flush">নিচে ফাঁকা নয়</option>
          </select>
          <span className="font-normal text-[#7a86a1]">(“নোটিশ” ডিজাইনে কাজ করে)</span>
        </label>
      </details>
    </Panel>
  );
}

function TypeFields({ block, set }: { block: SiteBlock; set: (patch: Partial<SiteBlock>) => void }): ReactNode {
  switch (block.type) {
    case "tiles": {
      const b = block as BlockOf<"tiles">;
      return (
        <>
          <TextArea label="ভূমিকা (ঐচ্ছিক)" value={b.intro} onChange={(v) => set({ intro: v })} rows={2} />
          <ListEditor
            label="কার্ড"
            items={b.items}
            max={24}
            addLabel="কার্ড যোগ করুন"
            make={() => ({ icon: "⭐", image: "", title: "", text: "" })}
            onChange={(items) => set({ items } as Partial<SiteBlock>)}
            render={(it, setIt) => (
              <>
                <div className="grid gap-2 sm:grid-cols-[110px_1fr]">
                  <TextInput label="আইকন (ইমোজি)" value={it.icon} maxLength={16} onChange={(v) => setIt({ ...it, icon: v })} />
                  <TextInput label="শিরোনাম" value={it.title} onChange={(v) => setIt({ ...it, title: v })} />
                </div>
                <TextArea label="লেখা" value={it.text} rows={2} onChange={(v) => setIt({ ...it, text: v })} />
                <ImageInput
                  label="আইকনের বদলে ছবি (ঐচ্ছিক)"
                  kind="icon"
                  value={it.image}
                  onChange={(v) => setIt({ ...it, image: v })}
                />
              </>
            )}
          />
        </>
      );
    }
    case "steps": {
      const b = block as BlockOf<"steps">;
      return (
        <>
          <TextArea label="ভূমিকা (ঐচ্ছিক)" value={b.intro} onChange={(v) => set({ intro: v })} rows={2} />
          <ListEditor
            label="ধাপ / টিপস"
            items={b.items}
            addLabel="নতুন ধাপ"
            make={() => ({ title: "", text: "" })}
            onChange={(items) => set({ items } as Partial<SiteBlock>)}
            render={(it, setIt) => (
              <>
                <TextInput label="শিরোনাম" value={it.title} onChange={(v) => setIt({ ...it, title: v })} />
                <TextArea label="বিস্তারিত" value={it.text} rows={2} onChange={(v) => setIt({ ...it, text: v })} />
              </>
            )}
          />
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <TextInput label="নোটের বোল্ড লেবেল" value={b.noteLabel} onChange={(v) => set({ noteLabel: v } as Partial<SiteBlock>)} placeholder="মনে রাখবেন:" />
            <TextArea label="নোট (ঐচ্ছিক)" value={b.note} rows={2} onChange={(v) => set({ note: v } as Partial<SiteBlock>)} />
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#3d4f72]">
            নম্বর:
            <select
              className="h-8 rounded-md border border-[#cdd8ec] bg-white px-2 text-xs"
              value={b.numerals}
              onChange={(e) => set({ numerals: e.target.value as "bn" | "en" } as Partial<SiteBlock>)}
            >
              <option value="bn">বাংলা (১, ২, ৩)</option>
              <option value="en">English (1, 2, 3)</option>
            </select>
          </label>
          <label className={selectLabelCls}>
            সাজানো:
            <select
              className={selectCls}
              value={b.layout}
              onChange={(e) => set({ layout: e.target.value as "list" | "cards" } as Partial<SiteBlock>)}
            >
              <option value="list">একটির নিচে একটি</option>
              <option value="cards">পাশাপাশি কার্ড (বড় স্ক্রিনে) — নম্বর বামে, লেখা ডানে</option>
            </select>
          </label>
        </>
      );
    }
    case "note": {
      const b = block as BlockOf<"note">;
      return (
        <>
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <TextInput label="বোল্ড লেবেল" value={b.label} onChange={(v) => set({ label: v } as Partial<SiteBlock>)} placeholder="মনে রাখবেন:" />
            <TextArea label="লেখা" value={b.text} rows={3} hint={MARKUP_HINT} onChange={(v) => set({ text: v } as Partial<SiteBlock>)} />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <TextInput label="আইকন (ইমোজি, ঐচ্ছিক)" value={b.icon} maxLength={16} placeholder="⚠️" className="w-40" onChange={(v) => set({ icon: v } as Partial<SiteBlock>)} />
            <label className={`${selectLabelCls} h-10`}>
              বক্সের ধরন:
              <select
                className={selectCls}
                value={b.variant}
                onChange={(e) => set({ variant: e.target.value as "accent" | "primary" | "warn" } as Partial<SiteBlock>)}
              >
                <option value="accent">সাধারণ (অ্যাকসেন্ট দাগ)</option>
                <option value="primary">ভূমিকা (প্রধান রঙের দাগ)</option>
                <option value="warn">সতর্কতা (হলুদ)</option>
              </select>
            </label>
          </div>
          <ActionsEditor items={b.actions} onChange={(actions) => set({ actions } as Partial<SiteBlock>)} />
        </>
      );
    }
    case "band": {
      const b = block as BlockOf<"band">;
      return (
        <>
          <TextArea label="লেখা" value={b.text} rows={2} onChange={(v) => set({ text: v } as Partial<SiteBlock>)} />
          <ListEditor
            label="আইটেম"
            items={b.items}
            max={24}
            addLabel="আইটেম যোগ করুন"
            make={() => ({ title: "✓ ", text: "" })}
            onChange={(items) => set({ items } as Partial<SiteBlock>)}
            render={(it, setIt) => (
              <>
                <TextInput label="শিরোনাম" value={it.title} onChange={(v) => setIt({ ...it, title: v })} />
                <TextArea label="লেখা" value={it.text} rows={2} onChange={(v) => setIt({ ...it, text: v })} />
              </>
            )}
          />
        </>
      );
    }
    case "warning": {
      const b = block as BlockOf<"warning">;
      return (
        <>
          <ListEditor
            label="সতর্কতার পয়েন্ট"
            items={b.items}
            addLabel="পয়েন্ট যোগ করুন"
            make={() => ""}
            onChange={(items) => set({ items } as Partial<SiteBlock>)}
            render={(it, setIt) => <TextArea label="লেখা" value={it} rows={2} onChange={setIt} />}
          />
          <p className="text-[11px] text-[#7a86a1]">{MARKUP_HINT} — যেমন: [ওয়ারেন্টির শর্তাবলি](/page/warranty)</p>
          <ActionsEditor items={b.actions} onChange={(actions) => set({ actions } as Partial<SiteBlock>)} />
        </>
      );
    }
    case "faq": {
      const b = block as BlockOf<"faq">;
      return (
        <ListEditor
          label="প্রশ্ন ও উত্তর"
          items={b.items}
          max={40}
          addLabel="প্রশ্ন যোগ করুন"
          make={() => ({ q: "", a: "" })}
          onChange={(items) => set({ items } as Partial<SiteBlock>)}
          render={(it, setIt) => (
            <>
              <TextInput label="প্রশ্ন" value={it.q} onChange={(v) => setIt({ ...it, q: v })} />
              <TextArea label="উত্তর" value={it.a} rows={3} onChange={(v) => setIt({ ...it, a: v })} />
            </>
          )}
        />
      );
    }
    case "contact": {
      const b = block as BlockOf<"contact">;
      return (
        <>
          <TextArea label="লেখা" value={b.text} rows={3} onChange={(v) => set({ text: v } as Partial<SiteBlock>)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput label="বাটনের লেখা" value={b.buttonLabel} onChange={(v) => set({ buttonLabel: v } as Partial<SiteBlock>)} placeholder="কল করুন: 01XXXXXXXXX" />
            <TextInput
              label="কল নম্বর"
              value={b.phone}
              dir="ltr"
              hint="খালি রাখলে পেজের যোগাযোগ নম্বর ব্যবহার হবে"
              onChange={(v) => set({ phone: v } as Partial<SiteBlock>)}
            />
            <TextInput label="দ্বিতীয় লিংকের লেখা (ঐচ্ছিক)" value={b.linkLabel} onChange={(v) => set({ linkLabel: v } as Partial<SiteBlock>)} placeholder="ওয়ারেন্টির শর্তাবলি দেখুন →" />
            <TextInput label="দ্বিতীয় লিংক" value={b.linkHref} dir="ltr" placeholder="/page/warranty বা https://…" onChange={(v) => set({ linkHref: v } as Partial<SiteBlock>)} />
          </div>
        </>
      );
    }
    case "image": {
      const b = block as BlockOf<"image">;
      return (
        <>
          <ImageInput label="ছবি" value={b.image} onChange={(v) => set({ image: v } as Partial<SiteBlock>)} />
          <TextArea label="ক্যাপশন (ঐচ্ছিক)" value={b.caption} rows={2} onChange={(v) => set({ caption: v } as Partial<SiteBlock>)} />
          <TextInput label="ক্লিক করলে লিংক (ঐচ্ছিক)" value={b.href} dir="ltr" placeholder="https://…" onChange={(v) => set({ href: v } as Partial<SiteBlock>)} />
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#3d4f72]">
            <input type="checkbox" checked={b.rounded} onChange={(e) => set({ rounded: e.target.checked } as Partial<SiteBlock>)} />
            গোল কোণা
          </label>
        </>
      );
    }
    case "text": {
      const b = block as BlockOf<"text">;
      return (
        <>
          <TextArea
            label="লেখা"
            value={b.body}
            rows={6}
            hint={`ফাঁকা লাইন দিলে নতুন প্যারাগ্রাফ। ${MARKUP_HINT}`}
            onChange={(v) => set({ body: v } as Partial<SiteBlock>)}
          />
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#3d4f72]">
            সাজানো:
            <select
              className="h-8 rounded-md border border-[#cdd8ec] bg-white px-2 text-xs"
              value={b.align}
              onChange={(e) => set({ align: e.target.value as "left" | "center" } as Partial<SiteBlock>)}
            >
              <option value="left">বামে</option>
              <option value="center">মাঝে</option>
            </select>
          </label>
          <ActionsEditor items={b.actions} onChange={(actions) => set({ actions } as Partial<SiteBlock>)} />
        </>
      );
    }
    case "links": {
      const b = block as BlockOf<"links">;
      return (
        <ListEditor
          label="লিংক"
          items={b.items}
          max={16}
          addLabel="লিংক যোগ করুন"
          make={() => ({ label: "", href: "" })}
          onChange={(items) => set({ items } as Partial<SiteBlock>)}
          render={(it, setIt) => (
            <div className="grid gap-2 sm:grid-cols-2">
              <TextInput label="লেখা" value={it.label} maxLength={60} onChange={(v) => setIt({ ...it, label: v })} />
              <TextInput label="লিংক" value={it.href} dir="ltr" placeholder="#faq বা /page/warranty" onChange={(v) => setIt({ ...it, href: v.trim() })} />
            </div>
          )}
        />
      );
    }
    case "compare": {
      const b = block as BlockOf<"compare">;
      return (
        <>
          <TextArea label="ভূমিকা (ঐচ্ছিক)" value={b.intro} onChange={(v) => set({ intro: v } as Partial<SiteBlock>)} rows={2} />
          <ListEditor
            label="বক্স"
            items={b.boxes}
            max={4}
            addLabel="বক্স যোগ করুন"
            make={() => ({ tone: "ok" as const, icon: "✓", title: "", items: [""] })}
            onChange={(boxes) => set({ boxes } as Partial<SiteBlock>)}
            render={(bx, setBx) => (
              <>
                <div className="grid gap-2 sm:grid-cols-[150px_90px_1fr]">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-[#3d4f72]">
                    রং
                    <select
                      className="h-10 rounded-md border border-[#cdd8ec] bg-white px-2 text-sm"
                      value={bx.tone}
                      onChange={(e) => setBx({ ...bx, tone: e.target.value as "ok" | "bad" | "neutral" })}
                    >
                      <option value="ok">✓ সবুজ (সচল)</option>
                      <option value="bad">✕ লাল (বাতিল)</option>
                      <option value="neutral">প্রধান রং</option>
                    </select>
                  </label>
                  <TextInput label="চিহ্ন" value={bx.icon} maxLength={8} onChange={(v) => setBx({ ...bx, icon: v })} />
                  <TextInput label="বক্সের শিরোনাম" value={bx.title} onChange={(v) => setBx({ ...bx, title: v })} />
                </div>
                <TextArea
                  label="পয়েন্ট (প্রতি লাইনে একটি)"
                  value={bx.items.join("\n")}
                  rows={Math.max(4, bx.items.length + 1)}
                  hint={MARKUP_HINT}
                  onChange={(v) => setBx({ ...bx, items: v.split("\n").slice(0, 30) })}
                />
              </>
            )}
          />
        </>
      );
    }
    case "table": {
      const b = block as BlockOf<"table">;
      const n = Math.max(1, b.columns.length);
      const fit = (r: string[]) => Array.from({ length: n }, (_, i) => r[i] ?? "");
      return (
        <>
          <TextArea
            label="কলামের শিরোনাম (প্রতি লাইনে একটি, সর্বোচ্চ ৬)"
            value={b.columns.join("\n")}
            rows={Math.max(3, b.columns.length + 1)}
            onChange={(v) => set({ columns: v.split("\n").slice(0, 6) } as Partial<SiteBlock>)}
          />
          <ListEditor
            label="সারি"
            items={b.rows}
            max={40}
            addLabel="সারি যোগ করুন"
            make={() => fit([])}
            onChange={(rows) => set({ rows } as Partial<SiteBlock>)}
            render={(row, setRow) => (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {fit(row).map((cell, i) => (
                  <TextArea
                    key={i}
                    label={b.columns[i] || `কলাম ${i + 1}`}
                    value={cell}
                    rows={2}
                    onChange={(v) => setRow(fit(row).map((c, k) => (k === i ? v : c)))}
                  />
                ))}
              </div>
            )}
          />
        </>
      );
    }
    case "products": {
      const b = block as BlockOf<"products">;
      return (
        <>
          <TextArea label="ভূমিকা (ঐচ্ছিক)" value={b.intro} onChange={(v) => set({ intro: v })} rows={2} />
          <div className="grid gap-2 sm:grid-cols-3">
            <TextInput label="বিস্তারিত বাটনের লেখা" value={b.detailLabel} placeholder="বিস্তারিত দেখুন" onChange={(v) => set({ detailLabel: v } as Partial<SiteBlock>)} />
            <TextInput label="অর্ডার বাটনের লেখা" value={b.orderLabel} placeholder="অর্ডার / কোটেশন নিন" onChange={(v) => set({ orderLabel: v } as Partial<SiteBlock>)} />
            <TextInput label="কল বাটনের লেখা" value={b.callLabel} placeholder="সরাসরি কল করুন" onChange={(v) => set({ callLabel: v } as Partial<SiteBlock>)} />
          </div>
          <ListEditor
            label="পণ্য"
            items={b.items}
            max={60}
            addLabel="পণ্য যোগ করুন"
            make={newProductItem}
            onChange={(items) => set({ items } as Partial<SiteBlock>)}
            render={(it, setIt) => (
              <>
                <TextInput label="পণ্যের নাম" value={it.title} onChange={(v) => setIt({ ...it, title: v })} />
                <div className="grid gap-2 sm:grid-cols-2">
                  <TextInput label="ক্যাটাগরি (ফিল্টার বাটন)" value={it.category} placeholder="নিজস্ব আইপিএস" onChange={(v) => setIt({ ...it, category: v })} />
                  <TextInput label="ছবির উপরের ট্যাগ" value={it.badge} placeholder="নিজস্ব উৎপাদন" onChange={(v) => setIt({ ...it, badge: v })} />
                  <TextInput label="দাম" value={it.price} placeholder="৳ ১১,৫০০" onChange={(v) => setIt({ ...it, price: v })} />
                  <TextInput label="ওয়ারেন্টি" value={it.warranty} placeholder="২ বছরের ওয়ারেন্টি" onChange={(v) => setIt({ ...it, warranty: v })} />
                </div>
                <TextArea label="ছোট বিবরণ" value={it.short} rows={2} onChange={(v) => setIt({ ...it, short: v })} />
                <ImageInput label="পণ্যের ছবি" value={it.image} onChange={(v) => setIt({ ...it, image: v })} />
                <ListEditor
                  label="বিস্তারিত টেবিল (বামে বিষয়, ডানে তথ্য)"
                  items={it.specs}
                  max={16}
                  addLabel="সারি যোগ করুন"
                  make={() => ({ label: "", value: "" })}
                  onChange={(specs) => setIt({ ...it, specs })}
                  render={(s, setS) => (
                    <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr]">
                      <TextInput label="বিষয়" value={s.label} onChange={(v) => setS({ ...s, label: v })} />
                      <TextInput label="তথ্য" value={s.value} onChange={(v) => setS({ ...s, value: v })} />
                    </div>
                  )}
                />
                <TextInput label="অর্ডার বাটনের লিংক (ফাঁকা রাখলে হোয়াটসঅ্যাপ / কল)" value={it.orderHref} onChange={(v) => setIt({ ...it, orderHref: v })} />
              </>
            )}
          />
        </>
      );
    }
    case "cards": {
      const b = block as BlockOf<"cards">;
      return (
        <>
          <ListEditor
            label="কার্ড (বামে লেবেল, ডানে নম্বর/লেখা — এক লাইনে)"
            items={b.items}
            max={12}
            addLabel="কার্ড যোগ করুন"
            make={() => ({ label: "", value: "", text: "", href: "" })}
            onChange={(items) => set({ items } as Partial<SiteBlock>)}
            render={(it, setIt) => (
              <>
                <div className="grid gap-2 sm:grid-cols-3">
                  <TextInput label="ছোট লেবেল (বামে)" value={it.label} placeholder="হটলাইন" onChange={(v) => setIt({ ...it, label: v })} />
                  <TextInput label="বড় লেখা (ডানে)" value={it.value} placeholder="01322-247773" onChange={(v) => setIt({ ...it, value: v })} />
                  <TextInput
                    label="ক্লিক করলে — লিংক বা ফোন নম্বর"
                    value={it.href}
                    dir="ltr"
                    placeholder="01322247773 বা https://wa.me/880…"
                    onChange={(v) => setIt({ ...it, href: v.trim() })}
                  />
                </div>
                <TextArea label="সাধারণ লেখা (ঐচ্ছিক — যেমন ঠিকানা)" value={it.text} rows={2} onChange={(v) => setIt({ ...it, text: v })} />
              </>
            )}
          />
          <TextArea label="নিচের লেখা (ঐচ্ছিক)" value={b.note} rows={2} placeholder="সেবার সময়: সকাল ৯টা – রাত ৯টা" onChange={(v) => set({ note: v } as Partial<SiteBlock>)} />
        </>
      );
    }
    default:
      return null;
  }
}
