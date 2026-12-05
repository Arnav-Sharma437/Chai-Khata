"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Coffee,
  LogOut,
  Loader2,
  LayoutDashboard,
  PlusCircle,
  Users,
  Package,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/types/database";

interface NavbarProps {
  userName: string;
  role: UserRole;
}

const SHOPKEEPER_LINKS = [
  { href: "/shopkeeper", label: "Home", fullLabel: "Dashboard", icon: LayoutDashboard },
  { href: "/shopkeeper/entry", label: "Entry", fullLabel: "Daily Entry", icon: PlusCircle },
  { href: "/shopkeeper/customers", label: "Customers", fullLabel: "Customers", icon: Users },
  { href: "/shopkeeper/products", label: "Products", fullLabel: "Products", icon: Package },
  { href: "/shopkeeper/payments", label: "Payments", fullLabel: "Payments", icon: Wallet },
];

export function Navbar({ userName, role }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="h-14 sm:h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <Link
                href={role === "shopkeeper" ? "/shopkeeper" : "/customer"}
                className="flex items-center gap-2 shrink-0"
              >
                <div className="h-8 w-8 rounded-lg bg-amber-600 text-white flex items-center justify-center">
                  <Coffee className="h-4 w-4" />
                </div>
                <span className="font-semibold text-base tracking-tight text-slate-900">
                  Chai Khata
                </span>
              </Link>

              {role === "shopkeeper" && (
                <nav className="hidden md:flex items-center gap-1">
                  {SHOPKEEPER_LINKS.map((link) => {
                    const active =
                      link.href === "/shopkeeper"
                        ? pathname === "/shopkeeper"
                        : pathname.startsWith(link.href);
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        prefetch={true}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                          active
                            ? "bg-slate-900 text-white"
                            : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                        }`}
                      >
                        {link.fullLabel}
                      </Link>
                    );
                  })}
                </nav>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col items-end">
                <span className="text-sm font-medium text-slate-900 leading-tight">
                  {userName}
                </span>
                <span className="text-xs text-slate-500 capitalize">{role}</span>
              </div>
              <button
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors"
              >
                {signingOut ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation for Shopkeeper */}
      {role === "shopkeeper" && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-2px_10px_rgba(15,23,42,0.06)]"
        >
          <div className="grid grid-cols-5 h-16">
            {SHOPKEEPER_LINKS.map((link) => {
              const Icon = link.icon;
              const active =
                link.href === "/shopkeeper"
                  ? pathname === "/shopkeeper"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch={true}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    active
                      ? "text-slate-900"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      active ? "text-amber-600 stroke-[2.25]" : ""
                    }`}
                  />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
