"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  UserPlus,
  Edit2,
  Trash2,
  BookOpen,
  Loader2,
  AlertCircle,
  X,
  Phone,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/utils";
import type { CustomerBalance } from "@/types/database";

interface CustomersClientProps {
  initialCustomers: CustomerBalance[];
}

export function CustomersClient({ initialCustomers }: CustomersClientProps) {
  const router = useRouter();
  const [customers, setCustomers] = useState<CustomerBalance[]>(initialCustomers);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerBalance | null>(null);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.mobile.toLowerCase().includes(q)
    );
  });

  function openAddModal() {
    setEditing(null);
    setName("");
    setMobile("");
    setNotes("");
    setError(null);
    setModalOpen(true);
  }

  function openEditModal(customer: CustomerBalance) {
    setEditing(customer);
    setName(customer.name);
    setMobile(customer.mobile);
    setNotes(customer.notes ?? "");
    setError(null);
    setModalOpen(true);
  }

  async function refreshCustomers() {
    const supabase = createClient();
    const { data } = await supabase
      .from("customer_balances")
      .select("*")
      .order("name", { ascending: true });
    if (data) {
      setCustomers(data as CustomerBalance[]);
    }
    router.refresh();
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const cleanedMobile = mobile.replace(/\D/g, "");

    if (!trimmedName) {
      setError("Customer name is required.");
      return;
    }
    if (cleanedMobile.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      if (editing) {
        const { error: updateErr } = await supabase
          .from("customers")
          .update({
            name: trimmedName,
            mobile: cleanedMobile,
            notes: notes.trim() || null,
          })
          .eq("id", editing.customer_id);

        if (updateErr) {
          setError(updateErr.message);
          return;
        }
      } else {
        const { error: insertErr } = await supabase.from("customers").insert({
          name: trimmedName,
          mobile: cleanedMobile,
          notes: notes.trim() || null,
        });

        if (insertErr) {
          setError(
            insertErr.message.includes("duplicate")
              ? "A customer with this mobile number already exists."
              : insertErr.message
          );
          return;
        }
      }

      setModalOpen(false);
      await refreshCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save customer.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(customer: CustomerBalance) {
    const confirmed = window.confirm(
      `Delete customer "${customer.name}"? This will also delete all their khata entries and payments.`
    );
    if (!confirmed) return;

    setDeletingId(customer.customer_id);
    try {
      const supabase = createClient();
      const { error: delErr } = await supabase
        .from("customers")
        .delete()
        .eq("id", customer.customer_id);

      if (delErr) {
        alert(delErr.message);
        return;
      }
      await refreshCustomers();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Customers
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage customer accounts, contact numbers, and view individual khatas.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
        >
          <UserPlus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or mobile number..."
          className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
        />
      </div>

      {/* Customers List */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {customers.length === 0
              ? "No customers yet. Click \"Add Customer\" to add your first customer."
              : "No customers match your search."}
          </div>
        ) : (
          <>
            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((c) => {
                const bal = Number(c.outstanding_balance || 0);
                return (
                  <div key={c.customer_id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/shopkeeper/customers/${c.customer_id}`}
                        className="min-w-0 flex-1"
                      >
                        <p className="font-semibold text-slate-900 truncate">
                          {c.name}
                        </p>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                          <Phone className="h-3 w-3" />
                          {c.mobile}
                        </span>
                      </Link>
                      <div className="text-right shrink-0">
                        <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                          Balance
                        </span>
                        <span
                          className={`text-base font-bold ${
                            bal > 0 ? "text-red-600" : "text-emerald-600"
                          }`}
                        >
                          {formatINR(bal)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                      <span>
                        Bought: <strong className="text-slate-700">{formatINR(c.total_purchases)}</strong> • Paid:{" "}
                        <strong className="text-emerald-700">{formatINR(c.total_payments)}</strong>
                      </span>
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/shopkeeper/customers/${c.customer_id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Khata
                        </Link>
                        <button
                          onClick={() => openEditModal(c)}
                          title="Edit customer"
                          className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(c)}
                          disabled={deletingId === c.customer_id}
                          title="Delete customer"
                          className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingId === c.customer_id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Purchases</th>
                    <th className="py-3 px-4">Paid</th>
                    <th className="py-3 px-4">Balance</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((c) => {
                    const bal = Number(c.outstanding_balance || 0);
                    return (
                      <tr key={c.customer_id} className="hover:bg-slate-50/60">
                        <td className="py-3.5 px-4">
                          <Link
                            href={`/shopkeeper/customers/${c.customer_id}`}
                            className="font-semibold text-slate-900 hover:underline block"
                          >
                            {c.name}
                          </Link>
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                            <Phone className="h-3 w-3" />
                            {c.mobile}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-700">
                          {formatINR(c.total_purchases)}
                        </td>
                        <td className="py-3.5 px-4 text-emerald-700 font-medium">
                          {formatINR(c.total_payments)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`font-semibold ${
                              bal > 0 ? "text-red-600" : "text-emerald-600"
                            }`}
                          >
                            {formatINR(bal)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Link
                              href={`/shopkeeper/customers/${c.customer_id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-medium transition-colors"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              Khata
                            </Link>
                            <button
                              onClick={() => openEditModal(c)}
                              title="Edit customer"
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(c)}
                              disabled={deletingId === c.customer_id}
                              title="Delete customer"
                              className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
                            >
                              {deletingId === c.customer_id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-900">
                {editing ? "Edit Customer" : "Add New Customer"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amit Kumar"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Office 3rd floor, Regular chai"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {saving ? "Saving..." : editing ? "Save Changes" : "Add Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
