import { createClient } from "@/lib/supabase/server";
import { PaymentsClient } from "@/components/shopkeeper/PaymentsClient";
import type { CustomerBalance, Payment } from "@/types/database";

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string }>;
}) {
  const { customerId } = await searchParams;
  const supabase = await createClient();

  const [{ data: customersData }, { data: paymentsData }] = await Promise.all([
    supabase
      .from("customer_balances")
      .select("*")
      .order("name", { ascending: true }),
    supabase
      .from("payments")
      .select("*, customers(id, name, mobile)")
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <PaymentsClient
      initialCustomers={(customersData ?? []) as CustomerBalance[]}
      initialPayments={(paymentsData ?? []) as unknown as Payment[]}
      initialCustomerId={customerId ?? ""}
    />
  );
}
