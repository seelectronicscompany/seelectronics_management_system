"use client";

import { BLOCK_TYPES, type BlockOf, type SiteBlock } from "@/lib/site-pages/types";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, Trash2 } from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { ColorInput, iconBtn, ImageInput, ListEditor, Panel, TextArea, TextInput } from "./fields";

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
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput label="শিরোনাম" value={block.heading} onChange={(v) => set({ heading: v })} maxLength={200} />
        {block.type !== "warning" && block.type !== "contact" && (
          <TextInput
            label="ছোট লেবেল (ডানে)"
            value={block.kicker}
            onChange={(v) => set({ kicker: v })}
            placeholder="01 / OVERVIEW"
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
        </>
      );
    }
    case "note": {
      const b = block as BlockOf<"note">;
      return (
        <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
          <TextInput label="বোল্ড লেবেল" value={b.label} onChange={(v) => set({ label: v } as Partial<SiteBlock>)} placeholder="মনে রাখবেন:" />
          <TextArea label="লেখা" value={b.text} rows={3} onChange={(v) => set({ text: v } as Partial<SiteBlock>)} />
        </div>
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
        <ListEditor
          label="সতর্কতার পয়েন্ট"
          items={b.items}
          addLabel="পয়েন্ট যোগ করুন"
          make={() => ""}
          onChange={(items) => set({ items } as Partial<SiteBlock>)}
          render={(it, setIt) => <TextArea label="লেখা" value={it} rows={2} onChange={setIt} />}
        />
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
            hint="ফাঁকা লাইন দিলে নতুন প্যারাগ্রাফ। **এভাবে** লিখলে বোল্ড হবে।"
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
        </>
      );
    }
    default:
      return null;
  }
}
