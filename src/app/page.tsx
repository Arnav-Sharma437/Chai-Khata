import Link from "next/link";
import { redirect } from "next/navigation";
import { Coffee, ArrowRight, ShieldCheck, MessageCircle, BookOpen } from "lucide-react";
import { getCurrentProfile } from "@/lib/auth";

export default async function HomePage() {
  const isConfigured =
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  if (isConfigured) {
    const profile = await getCurrentProfile();
    if (profile) {
      redirect(profile.role === "shopkeeper" ? "/shopkeeper" : "/customer");
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-amber-600 text-white flex items-center justify-center">
              <Coffee className="h-5 w-5" />
            </div>
            <span className="font-semibold text-lg tracking-tight">Chai Khata</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-16 w-full">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium mb-6">
              Digital Khata for Tea Stalls &amp; Local Shops
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-tight">
              Simple daily credit &amp; billing, without paper registers.
            </h1>
            <p className="mt-4 text-lg text-slate-600 leading-relaxed">
              Record daily Chai, Maggie, Paratha, and snack orders in seconds.
              Track customer balances accurately, log payments, and send instant
              WhatsApp bills.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors"
              >
                Sign In to Portal
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-50 transition-colors"
              >
                Create Account
              </Link>
            </div>
          </div>

          <div className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/60">
              <BookOpen className="h-5 w-5 text-amber-600 mb-3" />
              <h2 className="font-semibold text-slate-900">Quick Daily Entries</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Select a customer, tap items and quantities, and add to their khata
                in a few clicks with price snapshots.
              </p>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/60">
              <MessageCircle className="h-5 w-5 text-emerald-600 mb-3" />
              <h2 className="font-semibold text-slate-900">WhatsApp Bills</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Share itemized daily bills with previous and final outstanding
                balances directly via WhatsApp click-to-chat.
              </p>
            </div>
            <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/60">
              <ShieldCheck className="h-5 w-5 text-slate-700 mb-3" />
              <h2 className="font-semibold text-slate-900">Customer Portal</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Customers securely view only their own purchase history, item
                details, payments, and pending balance.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
