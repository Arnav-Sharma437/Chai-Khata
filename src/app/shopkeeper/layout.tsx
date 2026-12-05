import { requireRole } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";

export const dynamic = "force-dynamic";

export default async function ShopkeeperLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole("shopkeeper");

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar userName={profile.full_name || "Shopkeeper"} role="shopkeeper" />
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 pb-24 md:pb-8">
        {children}
      </main>
    </div>
  );
}
