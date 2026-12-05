import Link from "next/link";
import {
  Users,
  IndianRupee,
  TrendingUp,
  PlusCircle,
  Wallet,
  UserPlus,
  ArrowRight,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatINR, getTodayISO } from "@/lib/utils";
import type { CustomerBalance, KhataEntry } from "@/types/database";

export default async function ShopkeeperDashboardPage() {
  const supabase = await createClient();
  const today = getTodayISO();

  const [
    { data: balancesData },
    { data: todayEntriesData },
    { data: recentEntriesData },
  ] = await Promise.all([
    supabase
      .from("customer_balances")
      .select("*")
      .order("outstanding_balance", { ascending: false }),
    supabase
      .from("khata_entries")
      .select("total_amount")
      .eq("entry_date", today),
    supabase
      .from("khata_entries")
      .select(
        "id, customer_id, entry_date, total_amount, note, created_at, customers(id, name, mobile), entry_items(id, product_name, quantity, unit_price, line_total)"
      )
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const balances = (balancesData ?? []) as CustomerBalance[];
  const totalCustomers = balances.length;
  const todaysSales = (todayEntriesData ?? []).reduce(
    (sum, row) => sum + Number(row.total_amount || 0),
    0
  );
  const totalOutstanding = balances.reduce(
    (sum, c) => sum + Math.max(0, Number(c.outstanding_balance || 0)),
    0
  );

  const recentEntries = (recentEntriesData ?? []) as unknown as KhataEntry[];
  const pendingCustomers = balances
    .filter((c) => Number(c.outstanding_balance) > 0)
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Shopkeeper Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Overview of today&apos;s sales, customer balances, and recent khata entries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/shopkeeper/entry"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
          >
            <PlusCircle className="h-4 w-4" />
            Add to Khata
          </Link>
          <Link
            href="/shopkeeper/payments"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
          >
            <Wallet className="h-4 w-4" />
            Record Payment
          </Link>
          <Link
            href="/shopkeeper/customers"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            Customers
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Customers
            </span>
            <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {totalCustomers}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Today&apos;s Sales
            </span>
            <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-emerald-700">
            {formatINR(todaysSales)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">
              Total Outstanding
            </span>
            <div className="h-9 w-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
              <IndianRupee className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-bold text-red-600">
            {formatINR(totalOutstanding)}
          </p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Recent Transactions</h2>
            <Link
              href="/shopkeeper/entry"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              New Entry <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentEntries.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No transactions recorded yet. Click &ldquo;Add to Khata&rdquo; to
              record your first sale.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentEntries.map((entry) => {
                const itemsSummary = (entry.entry_items ?? [])
                  .map((i) => `${i.product_name} × ${i.quantity}`)
                  .join(", ");
                return (
                  <div
                    key={entry.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/shopkeeper/customers/${entry.customer_id}`}
                        className="font-medium text-slate-900 hover:underline truncate block"
                      >
                        {entry.customers?.name ?? "Customer"}
                      </Link>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {formatDate(entry.entry_date)}
                        {itemsSummary ? ` • ${itemsSummary}` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-semibold text-slate-900">
                        {formatINR(entry.total_amount)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pending Balances */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Pending Balances</h2>
            <Link
              href="/shopkeeper/customers"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pendingCustomers.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              All customer balances are settled.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingCustomers.map((c) => (
                <Link
                  key={c.customer_id}
                  href={`/shopkeeper/customers/${c.customer_id}`}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.mobile}</p>
                  </div>
                  <span className="font-semibold text-red-600 shrink-0">
                    {formatINR(c.outstanding_balance)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
