"use client";

import clsx from "clsx";
import { ChevronDown, Wallet } from "lucide-react";
import { useState } from "react";

const reasonLabels: Record<string, string> = {
  out_of_warranty: "ওয়ারেন্টির বাইরে",
  out_of_city: "শহরের বাইরে",
  parts: "পার্টস খরচ",
  other: "অন্যান্য",
};

const statusMeta: Record<string, { label: string; cls: string }> = {
  due: { label: "বকেয়া", cls: "bg-[#5a3a0f] border-[#f0a429] text-[#ffd98f]" },
  paid: { label: "পরিশোধিত", cls: "bg-[#0f5a2c] border-[#22c55e] text-[#7df0a5]" },
  waived: { label: "মওকুফ", cls: "bg-[#0f2f6a] border-[#1f7cf0] text-[#8fc0ff]" },
};

type Props = {
  amount: number;
  paidAmount: number;
  status: string;
  reason: string;
  note: string | null;
};

function taka(n: number) {
  return `৳${Number(n || 0).toLocaleString("en-BD")}`;
}

export default function ServiceChargeNote({ amount, paidAmount, status, reason, note }: Props) {
  const [open, setOpen] = useState(false);
  const meta = statusMeta[status] ?? statusMeta.due;
  const due = Math.max(0, Number(amount || 0) - Number(paidAmount || 0));
  const hasNote = Boolean(note && note.trim());

  return (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      className="w-full text-left rounded-md bg-[#5a3a0f]/25 border border-[#f0a429]/40 px-2.5 py-2 flex flex-col gap-1.5 text-[12px]"
      aria-expanded={open}
    >
      <span className="flex items-center gap-2">
        <span className="size-6 rounded-md bg-[#f0a429]/20 text-[#ffd98f] flex items-center justify-center shrink-0">
          <Wallet size={14} />
        </span>
        <span className="flex flex-col min-w-0 flex-1 leading-tight">
          <span className="text-white/70">সার্ভিস চার্জ</span>
          <b className="text-[13px] text-[#ffd98f]">{taka(amount)}</b>
        </span>
        <span className={clsx("shrink-0 inline-flex items-center h-6 px-2 rounded-md border text-[11px] font-bold", meta.cls)}>{meta.label}</span>
        {hasNote && (
          <ChevronDown size={15} className={clsx("shrink-0 text-white/60 transition-transform", open && "rotate-180")} />
        )}
      </span>

      <span className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-white/80">
        <span>ধরন: <b className="text-white/90">{reasonLabels[reason] ?? reason}</b></span>
        {status !== "waived" && <span>পরিশোধিত: <b className="text-[#7df0a5]">{taka(paidAmount)}</b></span>}
        {status === "due" && due > 0 && <span>বকেয়া: <b className="text-[#ffb3bd]">{taka(due)}</b></span>}
      </span>

      {hasNote && (
        <span className={clsx("text-[11.5px] text-white/75 whitespace-pre-line", !open && "line-clamp-2")}>
          {note}
        </span>
      )}
    </button>
  );
}
