import { createClient } from "@/lib/supabase/server";
import { DailyEntryClient } from "@/components/shopkeeper/DailyEntryClient";
import type { CustomerBalance, Product } from "@/types/database";

export default async function DailyEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string }>;
}) {
  const { customerId } = await searchParams;
  const supabase = await createClient();

  const [{ data: customersData }, { data: productsData }] = await Promise.all([
    supabase
      .from("customer_balances")
      .select("*")
      .order("name", { ascending: true }),
    supabase
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("name", { ascending: true }),
  ]);

  return (
    <DailyEntryClient
      customers={(customersData ?? []) as CustomerBalance[]}
      products={(productsData ?? []) as Product[]}
      initialCustomerId={customerId ?? ""}
    />
  );
}
