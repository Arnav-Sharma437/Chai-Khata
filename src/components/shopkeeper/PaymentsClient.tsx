"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Wallet,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDate, formatINR, getTodayISO } from "@/lib/utils";
import type { CustomerBalance, Payment } from "@/types/database";

interface PaymentsClientProps {
  initialCustomers: CustomerBalance[];
  initialPayments: Payment[];
  initialCustomerId: string;
}

export function PaymentsClient({
  initialCustomers,
  initialPayments,
  initialCustomerId,
}: PaymentsClientProps) {
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerBalance[]>(initialCustomers);
  const [payments, setPayments] = useState<Payment[]>(initialPayments);
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "card" | "other">("cash");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.customer_id === customerId) ?? null,
    [customers, customerId]
  );

  async function refreshData() {
    const supabase = createClient();
    const [{ data: cData }, { data: pData }] = await Promise.all([
      supabase
        .from("customer_balances")
        .select("*")
        .order("name", { ascending: true }),
      supabase
        .from("payments")
        .select("*, customers(id, name, mobile)")
        .order("payment_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    if (cData) setCustomers(cData as CustomerBalance[]);
    if (pData) setPayments(pData as unknown as Payment[]);
    router.refresh();
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!customerId || !selectedCustomer) {
      setError("Please select a customer.");
      return;
    }

    const parsedAmount = parseFloat(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Payment amount must be greater than zero.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error: insertErr } = await supabase.from("payments").insert({
        customer_id: customerId,
        amount: parsedAmount,
        payment_date: paymentDate,
        payment_mode: paymentMode,
        note: note.trim() || null,
      });

      if (insertErr) {
        setError(insertErr.message);
        return;
      }

      setSuccess(
        `Recorded payment of ${formatINR(parsedAmount)} from ${selectedCustomer.name}.`
      );
      setAmount("");
      setNote("");
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record payment.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(payment: Payment) {
    const confirmed = window.confirm(
      `Delete payment of ${formatINR(payment.amount)}? Customer's outstanding balance will update automatically.`
    );
    if (!confirmed) return;

    setDeletingId(payment.id);
    try {
      const supabase = createClient();
      const { error: delErr } = await supabase
        .from("payments")
        .delete()
        .eq("id", payment.id);
      if (delErr) {
        alert(delErr.message);
        return;
      }
      await refreshData();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Payments
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Record customer payments and view payment history. Balances update
          automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Record Payment Form */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs h-fit">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200 mb-4">
            <Wallet className="h-4 w-4 text-emerald-600" />
            <h2 className="font-semibold text-slate-900">Record Payment</h2>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Customer *
              </label>
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="">-- Select Customer --</option>
                {customers.map((c) => (
                  <option key={c.customer_id} value={c.customer_id}>
                    {c.name} (Bal: {formatINR(c.outstanding_balance)})
                  </option>
                ))}
              </select>
              {selectedCustomer && (
                <p className="text-xs text-slate-500 mt-1.5">
                  Current Outstanding:{" "}
                  <span
                    className={`font-semibold ${
                      Number(selectedCustomer.outstanding_balance) > 0
                        ? "text-red-600"
                        : "text-emerald-600"
                    }`}
                  >
                    {formatINR(selectedCustomer.outstanding_balance)}
                  </span>
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Payment Amount (₹) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 150"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Payment Date
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(
                      e.target.value as "cash" | "upi" | "card" | "other"
                    )
                  }
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Note (Optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Settled weekly bill"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Recording..." : "Record Payment"}
            </button>
          </form>
        </div>

        {/* Payment History Table */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-semibold text-slate-900">Payment History</h2>
          </div>

          {payments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No payments recorded yet.
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="md:hidden divide-y divide-slate-100">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/shopkeeper/customers/${p.customer_id}`}
                        className="font-medium text-slate-900 hover:underline truncate block"
                      >
                        {p.customers?.name ?? "Customer"}
                      </Link>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatDate(p.payment_date)} •{" "}
                        <span className="uppercase font-medium">
                          {p.payment_mode}
                        </span>
                        {p.note ? ` • ${p.note}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-semibold text-emerald-700">
                        {formatINR(p.amount)}
                      </span>
                      <button
                        onClick={() => handleDelete(p)}
                        disabled={deletingId === p.id}
                        title="Delete payment"
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deletingId === p.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Mode</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-4">
                          <Link
                            href={`/shopkeeper/customers/${p.customer_id}`}
                            className="font-medium text-slate-900 hover:underline"
                          >
                            {p.customers?.name ?? "Customer"}
                          </Link>
                          {p.note && (
                            <p className="text-xs text-slate-500 mt-0.5">{p.note}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {formatDate(p.payment_date)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium uppercase">
                            {p.payment_mode}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-emerald-700">
                          {formatINR(p.amount)}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => handleDelete(p)}
                            disabled={deletingId === p.id}
                            title="Delete payment"
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {deletingId === p.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
