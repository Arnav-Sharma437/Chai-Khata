-- Migration 003: Grant schema, table, view, and function privileges to Supabase roles
-- Note: Row Level Security (RLS) policies still enforce row-level access control.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.khata_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.entry_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT SELECT ON public.customer_balances TO authenticated;

GRANT EXECUTE ON FUNCTION public.has_shopkeeper() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_shopkeeper() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_khata_entry(UUID, DATE, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_profile() TO authenticated;
