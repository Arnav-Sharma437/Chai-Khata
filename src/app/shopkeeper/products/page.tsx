import { createClient } from "@/lib/supabase/server";
import { ProductsClient } from "@/components/shopkeeper/ProductsClient";
import type { Product } from "@/types/database";

export default async function ProductsPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("*")
    .order("name", { ascending: true });

  return <ProductsClient initialProducts={(data ?? []) as Product[]} />;
}
