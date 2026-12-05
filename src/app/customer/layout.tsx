import { requireRole } from "@/lib/auth";
import { Navbar } from "@/components/Navbar";

export const dynamic = "force-dynamic";

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireRole("customer");

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar userName={profile.full_name || "Customer"} role="customer" />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
