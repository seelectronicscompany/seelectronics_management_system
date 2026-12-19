import { StoreShell } from "@/components/features/store-apps";
import Link from "next/link";

export default function AppStoreNotFound() {
  return (
    <StoreShell compact>
      <div className="rounded-md border border-[#dfe6f2] bg-white p-8 text-center">
        <p className="text-lg font-bold">অ্যাপটি পাওয়া যায়নি</p>
        <p className="mt-1 text-sm text-[#5b6784]">লিংকটি ভুল অথবা অ্যাপটি আর স্টোরে নেই।</p>
        <Link
          href="/app-store"
          className="mt-4 inline-flex h-10 items-center rounded-md bg-[#0b3d91] px-4 text-sm font-bold text-white"
        >
          সকল অ্যাপ দেখুন
        </Link>
      </div>
    </StoreShell>
  );
}
