import { createClient } from "@/lib/supabase/server";
import { CustomersClient } from "@/components/shopkeeper/CustomersClient";
import type { CustomerBalance } from "@/types/database";

export default async function CustomersPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("customer_balances")
    .select("*")
    .order("name", { ascending: true });

  return (
    <CustomersClient initialCustomers={(data ?? []) as CustomerBalance[]} />
  );
}
