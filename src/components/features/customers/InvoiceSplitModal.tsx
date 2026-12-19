"use client";

import { splitInvoiceToNewCustomer } from "@/actions";
import { Modal } from "@/components";
import { useState } from "react";
import { toast } from "react-toastify";

/**
 * Splits ONE invoice out of a customer account into its own NEW account with a
 * different phone number. Use when one account really holds purchases for two
 * separate people/units (e.g. two army units) so each gets its own number and
 * its own SMS. Name/address default to the invoice's; phone is required.
 */
export default function InvoiceSplitModal({
  invoiceId,
  invoiceNumber,
  defaultName,
  defaultPhone,
  defaultAddress,
  onClose,
  onDone,
}: {
  invoiceId: string;
  invoiceNumber: string;
  defaultName?: string;
  defaultPhone?: string;
  defaultAddress?: string;
  onClose: () => void;
  onDone?: () => void;
}) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState(defaultName ?? "");
  const [address, setAddress] = useState(defaultAddress ?? "");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    const p = phone.trim();
    if (!p) {
      toast("নতুন ফোন নম্বর দিন", { type: "error" });
      return;
    }
    if (defaultPhone && p === defaultPhone.trim()) {
      toast("আলাদা করতে ভিন্ন একটি নম্বর দিন", { type: "error" });
      return;
    }
    setSaving(true);
    const res = await splitInvoiceToNewCustomer(invoiceId, {
      phone: p,
      name: name.trim(),
      address: address.trim(),
    });
    setSaving(false);
    toast(res.message, { type: res.success ? "success" : "error" });
    if (res.success) {
      onDone?.();
      onClose();
    }
  };

  return (
    <Modal
      title={`আলাদা অ্যাকাউন্ট করুন · #${invoiceNumber}`}
      isVisible
      onClose={onClose}
      width="500"
    >
      <div className="space-y-4 p-1">
        <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
          এই ইনভয়েসটি (এবং এর পণ্যগুলো) একটি নতুন আলাদা অ্যাকাউন্টে সরানো হবে, একটি
          ভিন্ন ফোন নম্বর দিয়ে। পুরোনো অ্যাকাউন্টের বাকি ইনভয়েসগুলো ঠিক থাকবে।
          এরপর দুই নম্বরেই আলাদা করে SMS যাবে।
        </p>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            নতুন ফোন নম্বর <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            নাম
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="নতুন অ্যাকাউন্টের নাম"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            ঠিকানা
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="ঠিকানা"
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            বাতিল
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "সরানো হচ্ছে..." : "আলাদা করুন"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
