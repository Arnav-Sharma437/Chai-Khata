import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CustomerKhataClient } from "@/components/shopkeeper/CustomerKhataClient";
import type { CustomerBalance, KhataEntry, Payment } from "@/types/database";

export default async function CustomerKhataPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: customerData }, { data: entriesData }, { data: paymentsData }] =
    await Promise.all([
      supabase
        .from("customer_balances")
        .select("*")
        .eq("customer_id", id)
        .single(),
      supabase
        .from("khata_entries")
        .select("*, entry_items(*)")
        .eq("customer_id", id)
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("payments")
        .select("*")
        .eq("customer_id", id)
        .order("payment_date", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

  if (!customerData) {
    notFound();
  }

  return (
    <CustomerKhataClient
      customer={customerData as CustomerBalance}
      entries={(entriesData ?? []) as KhataEntry[]}
      payments={(paymentsData ?? []) as Payment[]}
    />
  );
}
