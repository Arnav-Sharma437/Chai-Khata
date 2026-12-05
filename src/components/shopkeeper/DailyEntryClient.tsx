"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  MessageCircle,
  Loader2,
  AlertCircle,
  ShoppingBag,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  buildWhatsAppBillUrl,
  formatINR,
  getTodayISO,
  type WhatsAppBillItem,
} from "@/lib/utils";
import type { CustomerBalance, Product } from "@/types/database";

interface DailyEntryClientProps {
  customers: CustomerBalance[];
  products: Product[];
  initialCustomerId: string;
}

interface CartItem {
  product: Product;
  quantity: number;
}

interface SavedReceipt {
  customerName: string;
  customerMobile: string;
  customerId: string;
  billDate: string;
  items: WhatsAppBillItem[];
  todaysTotal: number;
  previousBalance: number;
  finalBalance: number;
}

export function DailyEntryClient({
  customers,
  products,
  initialCustomerId,
}: DailyEntryClientProps) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [entryDate, setEntryDate] = useState(getTodayISO());
  const [note, setNote] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SavedReceipt | null>(null);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.customer_id === customerId) ?? null,
    [customers, customerId]
  );

  const todaysBill = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + Number(item.product.price) * item.quantity,
        0
      ),
    [cart]
  );

  const previousBalance = selectedCustomer
    ? Number(selectedCustomer.outstanding_balance || 0)
    : 0;
  const updatedBalance = previousBalance + todaysBill;

  function addProduct(product: Product) {
    setReceipt(null);
    setError(null);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: i.quantity + 1 }
            : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === productId
            ? { ...i, quantity: i.quantity + delta }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  }

  function removeItem(productId: string) {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!customerId || !selectedCustomer) {
      setError("Please select a customer.");
      return;
    }
    if (cart.length === 0) {
      setError("Please add at least one product to the bill.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const payloadItems = cart.map((item) => ({
        product_id: item.product.id,
        quantity: item.quantity,
      }));

      const { error: rpcErr } = await supabase.rpc("create_khata_entry", {
        p_customer_id: customerId,
        p_entry_date: entryDate,
        p_note: note.trim() || null,
        p_items: payloadItems,
      });

      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }

      const billItems: WhatsAppBillItem[] = cart.map((item) => ({
        product_name: item.product.name,
        quantity: item.quantity,
        unit_price: Number(item.product.price),
        line_total: Number(item.product.price) * item.quantity,
      }));

      setReceipt({
        customerName: selectedCustomer.name,
        customerMobile: selectedCustomer.mobile,
        customerId: selectedCustomer.customer_id,
        billDate: entryDate,
        items: billItems,
        todaysTotal: todaysBill,
        previousBalance,
        finalBalance: updatedBalance,
      });

      setCart([]);
      setNote("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save khata entry.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Daily Khata Entry
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Select a customer, tap products to add quantities, and save to their khata.
        </p>
      </div>

      {receipt && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />
            <div>
              <h2 className="font-semibold text-emerald-900">
                Added {formatINR(receipt.todaysTotal)} to {receipt.customerName}
                &apos;s Khata
              </h2>
              <p className="text-sm text-emerald-800 mt-0.5">
                Updated Balance:{" "}
                <span className="font-semibold">
                  {formatINR(receipt.finalBalance)}
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={buildWhatsAppBillUrl(receipt)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
            >
              <MessageCircle className="h-4 w-4" />
              Send Bill on WhatsApp
            </a>
            <Link
              href={`/shopkeeper/customers/${receipt.customerId}`}
              className="px-3.5 py-2 rounded-lg border border-emerald-300 bg-white text-emerald-900 text-sm font-medium hover:bg-emerald-100/50 transition-colors"
            >
              View Khata
            </Link>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Customer & Product Picker */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Customer *
                </label>
                <select
                  required
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setReceipt(null);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                >
                  <option value="">-- Select Customer --</option>
                  {customers.map((c) => (
                    <option key={c.customer_id} value={c.customer_id}>
                      {c.name} ({c.mobile}) — Bal: {formatINR(c.outstanding_balance)}
                    </option>
                  ))}
                </select>
                {customers.length === 0 && (
                  <p className="text-xs text-amber-700 mt-1.5">
                    No customers found.{" "}
                    <Link href="/shopkeeper/customers" className="underline font-medium">
                      Add a customer first
                    </Link>
                    .
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Bill Date
                </label>
                <input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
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
                placeholder="e.g. Morning tea & snacks"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {/* Tap-to-add Product Grid */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-slate-900">Tap Products to Add</h2>
              <Link
                href="/shopkeeper/products"
                className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
              >
                Manage Products
              </Link>
            </div>

            {products.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No active products available. Add or activate products first.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {products.map((product) => {
                  const inCart = cart.find((i) => i.product.id === product.id);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => addProduct(product)}
                      className={`p-3.5 rounded-xl border text-left transition-colors relative ${
                        inCart
                          ? "border-slate-900 bg-slate-50"
                          : "border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50/50"
                      }`}
                    >
                      <div className="font-semibold text-slate-900 text-sm">
                        {product.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        {formatINR(product.price)}
                      </div>
                      {inCart && (
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-slate-900 text-white text-xs font-semibold">
                          {inCart.quantity}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Bill Summary */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between h-fit sticky top-24">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
              <ShoppingBag className="h-4 w-4 text-slate-700" />
              <h2 className="font-semibold text-slate-900">Bill Summary</h2>
            </div>

            {cart.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No items selected yet. Tap a product on the left.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 my-2">
                {cart.map((item) => {
                  const lineTotal = Number(item.product.price) * item.quantity;
                  return (
                    <div
                      key={item.product.id}
                      className="py-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {item.product.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatINR(item.product.price)} each
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="inline-flex items-center border border-slate-200 rounded-lg">
                          <button
                            type="button"
                            onClick={() => updateQty(item.product.id, -1)}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-l-lg"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="px-2.5 text-sm font-medium text-slate-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.product.id, 1)}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-r-lg"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="text-sm font-semibold text-slate-900 w-16 text-right">
                          {formatINR(lineTotal)}
                        </span>

                        <button
                          type="button"
                          onClick={() => removeItem(item.product.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4 mt-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>Today&apos;s Bill</span>
              <span className="font-semibold text-slate-900">
                {formatINR(todaysBill)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600">
              <span>Previous Balance</span>
              <span className="font-medium text-slate-900">
                {formatINR(previousBalance)}
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-base font-bold">
              <span className="text-slate-900">Updated Balance</span>
              <span className={updatedBalance > 0 ? "text-red-600" : "text-emerald-600"}>
                {formatINR(updatedBalance)}
              </span>
            </div>

            <button
              type="submit"
              disabled={saving || cart.length === 0 || !customerId}
              className="w-full mt-3 py-3 px-4 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-colors"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Saving to Khata..." : "Add to Khata"}
            </button>
          </div>
        </div>

        {/* Sticky Mobile Quick-Submit Bar */}
        {cart.length > 0 && (
          <div className="lg:hidden fixed bottom-16 inset-x-0 z-30 bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-3 shadow-lg">
            <div>
              <p className="text-xs text-slate-300">
                {cart.reduce((s, i) => s + i.quantity, 0)} items •{" "}
                {selectedCustomer ? selectedCustomer.name : "Select customer"}
              </p>
              <p className="text-base font-bold">{formatINR(todaysBill)}</p>
            </div>
            <button
              type="submit"
              disabled={saving || !customerId}
              className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-sm font-semibold hover:bg-amber-400 disabled:opacity-50 flex items-center gap-1.5 shrink-0"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Saving..." : "Add to Khata"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
