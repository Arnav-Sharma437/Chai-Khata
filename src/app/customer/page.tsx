import { IndianRupee, ShoppingBag, Wallet } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth";
import { formatDate, formatINR } from "@/lib/utils";
import type { CustomerBalance, KhataEntry, Payment } from "@/types/database";

export default async function CustomerDashboardPage() {
  const profile = await requireRole("customer");
  const supabase = await createClient();

  // RLS ensures a customer can only read their own linked customer record
  const { data: customerBalance } = await supabase
    .from("customer_balances")
    .select("*")
    .eq("profile_id", profile.id)
    .maybeSingle();

  const balance = customerBalance as CustomerBalance | null;

  if (!balance) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">
          Welcome, {profile.full_name}
        </h1>
        <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">
          Your account is not linked to a khata record yet. Ask the shopkeeper
          to add your mobile number ({profile.phone || "not set"}) to your
          customer profile.
        </p>
      </div>
    );
  }

  const [{ data: entriesData }, { data: paymentsData }] = await Promise.all([
    supabase
      .from("khata_entries")
      .select("*, entry_items(*)")
      .eq("customer_id", balance.customer_id)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("payments")
      .select("*")
      .eq("customer_id", balance.customer_id)
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  const entries = (entriesData ?? []) as KhataEntry[];
  const payments = (paymentsData ?? []) as Payment[];
  const outstanding = Number(balance.outstanding_balance || 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          My Khata
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          {balance.name} • {balance.mobile}
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Outstanding Balance
            </span>
            <div
              className={`h-9 w-9 rounded-lg flex items-center justify-center ${
                outstanding > 0
                  ? "bg-red-50 text-red-600"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-3 text-3xl font-bold ${
              outstanding > 0 ? "text-red-600" : "text-emerald-600"
            }`}
          >
            {formatINR(outstanding)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Purchases
            </span>
            <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {formatINR(balance.total_purchases)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Payments
            </span>
            <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-emerald-600">
            {formatINR(balance.total_payments)}
          </p>
        </div>
      </div>

      {/* Purchase & Payment History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-semibold text-slate-900">
              Date-wise Purchase History
            </h2>
          </div>

          {entries.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No purchases recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <div key={entry.id} className="p-5">
                  <div className="flex items-center justify-between gap-4">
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
                    <span className="font-bold text-slate-900">
                      {formatINR(entry.total_amount)}
                    </span>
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
                  <span className="font-semibold text-emerald-600">
                    +{formatINR(p.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
