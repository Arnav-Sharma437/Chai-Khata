"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  MessageCircle,
  PlusCircle,
  Wallet,
  Trash2,
  Loader2,
  Phone,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  buildWhatsAppBillUrl,
  formatDate,
  formatINR,
  getTodayISO,
  type WhatsAppBillItem,
} from "@/lib/utils";
import type { CustomerBalance, KhataEntry, Payment } from "@/types/database";

interface CustomerKhataClientProps {
  customer: CustomerBalance;
  entries: KhataEntry[];
  payments: Payment[];
}

export function CustomerKhataClient({
  customer,
  entries,
  payments,
}: CustomerKhataClientProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  const today = getTodayISO();
  const outstanding = Number(customer.outstanding_balance || 0);

  // Build WhatsApp bill payload from today's entries (or latest entry if none today)
  const whatsAppUrl = useMemo(() => {
    const todaysEntries = entries.filter((e) => e.entry_date === today);
    const sourceEntries =
      todaysEntries.length > 0
        ? todaysEntries
        : entries.length > 0
          ? [entries[0]]
          : [];

    const items: WhatsAppBillItem[] = sourceEntries.flatMap((e) =>
      (e.entry_items ?? []).map((item) => ({
        product_name: item.product_name,
        quantity: item.quantity,
        unit_price: Number(item.unit_price),
        line_total: Number(item.line_total),
      }))
    );

    const todaysTotal = sourceEntries.reduce(
      (sum, e) => sum + Number(e.total_amount || 0),
      0
    );
    const billDate =
      sourceEntries.length > 0 ? sourceEntries[0].entry_date : today;
    const previousBalance = outstanding - todaysTotal;

    return buildWhatsAppBillUrl({
      customerName: customer.name,
      customerMobile: customer.mobile,
      billDate,
      items,
      todaysTotal,
      previousBalance,
      finalBalance: outstanding,
    });
  }, [customer, entries, outstanding, today]);

  async function deleteEntry(entryId: string) {
    const confirmed = window.confirm(
      "Delete this khata entry? The customer's balance will be recalculated automatically."
    );
    if (!confirmed) return;

    setBusyId(entryId);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("khata_entries")
        .delete()
        .eq("id", entryId);
      if (error) {
        alert(error.message);
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function deletePayment(paymentId: string) {
    const confirmed = window.confirm(
      "Delete this payment record? The customer's balance will be recalculated automatically."
    );
    if (!confirmed) return;

    setBusyId(paymentId);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("payments")
        .delete()
        .eq("id", paymentId);
      if (error) {
        alert(error.message);
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/shopkeeper/customers"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 mb-3"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Customers
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {customer.name}
            </h1>
            <div className="flex items-center gap-3 text-sm text-slate-500 mt-1">
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5" />
                {customer.mobile}
              </span>
              {customer.notes && <span>• {customer.notes}</span>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={whatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Send Bill on WhatsApp
            </a>
            <Link
              href={`/shopkeeper/entry?customerId=${customer.customer_id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
            >
              <PlusCircle className="h-4 w-4" />
              Add to Khata
            </Link>
            <Link
              href={`/shopkeeper/payments?customerId=${customer.customer_id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
            >
              <Wallet className="h-4 w-4" />
              Record Payment
            </Link>
          </div>
        </div>
      </div>

      {/* Balance Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <span className="text-sm font-medium text-slate-500">
            Total Purchases
          </span>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {formatINR(customer.total_purchases)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <span className="text-sm font-medium text-slate-500">
            Total Payments
          </span>
          <p className="mt-2 text-2xl font-bold text-emerald-600">
            {formatINR(customer.total_payments)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <span className="text-sm font-medium text-slate-500">
            Outstanding Balance
          </span>
          <p
            className={`mt-2 text-2xl font-bold ${
              outstanding > 0 ? "text-red-600" : "text-emerald-600"
            }`}
          >
            {formatINR(outstanding)}
          </p>
        </div>
      </div>

      {/* History Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Purchase History */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-semibold text-slate-900">Purchase History</h2>
          </div>

          {entries.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No purchases recorded for this customer yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <div key={entry.id} className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="text-sm font-semibold text-slate-900">
                        {formatDate(entry.entry_date)}
                      </span>
                      {entry.note && (
                        <p className="text-xs text-slate-500 mt-0.5">
                          {entry.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-slate-900">
                        {formatINR(entry.total_amount)}
                      </span>
                      <button
                        onClick={() => deleteEntry(entry.id)}
                        disabled={busyId === entry.id}
                        title="Delete entry"
                        className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-50"
                      >
                        {busyId === entry.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {entry.entry_items && entry.entry_items.length > 0 && (
                    <div className="mt-3 bg-slate-50 rounded-lg border border-slate-100 divide-y divide-slate-100">
                      {entry.entry_items.map((item) => (
                        <div
                          key={item.id}
                          className="px-3 py-2 flex items-center justify-between text-xs text-slate-700"
                        >
                          <span>
                            {item.product_name} × {item.quantity}{" "}
                            <span className="text-slate-400">
                              (@ {formatINR(item.unit_price)})
                            </span>
                          </span>
                          <span className="font-medium text-slate-900">
                            {formatINR(item.line_total)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Payment History */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden h-fit">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-semibold text-slate-900">Payment History</h2>
          </div>

          {payments.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No payments recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {formatDate(p.payment_date)}
                    </p>
                    <p className="text-xs text-slate-500 uppercase">
                      {p.payment_mode}
                      {p.note ? ` • ${p.note}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-emerald-600">
                      +{formatINR(p.amount)}
                    </span>
                    <button
                      onClick={() => deletePayment(p.id)}
                      disabled={busyId === p.id}
                      title="Delete payment"
                      className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-50"
                    >
                      {busyId === p.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
