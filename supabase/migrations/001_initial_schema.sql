-- Chai Khata: Initial Schema, RLS Policies, Functions & Default Products
-- Run this migration in your Supabase SQL Editor or via Supabase CLI.

-- Enable pgcrypto if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- Profiles table linked 1:1 with auth.users
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('shopkeeper', 'customer')),
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Customers table managed by shopkeeper; optionally linked to a customer auth profile
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  mobile TEXT NOT NULL UNIQUE CHECK (char_length(trim(mobile)) >= 10),
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Products catalog managed by shopkeeper
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) > 0),
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Daily Khata Entries (one bill/purchase event per customer)
CREATE TABLE IF NOT EXISTS public.khata_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  note TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Individual items inside a Khata Entry (snapshots product_name and unit_price at purchase time)
CREATE TABLE IF NOT EXISTS public.entry_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  khata_entry_id UUID NOT NULL REFERENCES public.khata_entries(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total NUMERIC(10, 2) NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Customer Payments
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'upi', 'card', 'other')),
  note TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_customers_profile_id ON public.customers(profile_id);
CREATE INDEX IF NOT EXISTS idx_customers_mobile ON public.customers(mobile);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON public.products(is_active);
CREATE INDEX IF NOT EXISTS idx_khata_entries_customer_id ON public.khata_entries(customer_id);
CREATE INDEX IF NOT EXISTS idx_khata_entries_entry_date ON public.khata_entries(entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_entry_items_khata_entry_id ON public.entry_items(khata_entry_id);
CREATE INDEX IF NOT EXISTS idx_payments_customer_id ON public.payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_payment_date ON public.payments(payment_date DESC);

-- ============================================================================
-- 3. UPDATED_AT TRIGGER
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_customers_updated_at ON public.customers;
CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 4. DERIVED BALANCES VIEW (Never store editable calculated balances)
-- ============================================================================

CREATE OR REPLACE VIEW public.customer_balances
WITH (security_invoker = true) AS
SELECT
  c.id AS customer_id,
  c.profile_id,
  c.name,
  c.mobile,
  c.notes,
  c.created_at,
  COALESCE(p_agg.total_purchases, 0)::NUMERIC(10, 2) AS total_purchases,
  COALESCE(pay_agg.total_payments, 0)::NUMERIC(10, 2) AS total_payments,
  (COALESCE(p_agg.total_purchases, 0) - COALESCE(pay_agg.total_payments, 0))::NUMERIC(10, 2) AS outstanding_balance
FROM public.customers c
LEFT JOIN (
  SELECT customer_id, SUM(total_amount) AS total_purchases
  FROM public.khata_entries
  GROUP BY customer_id
) p_agg ON p_agg.customer_id = c.id
LEFT JOIN (
  SELECT customer_id, SUM(amount) AS total_payments
  FROM public.payments
  GROUP BY customer_id
) pay_agg ON pay_agg.customer_id = c.id;

-- ============================================================================
-- 5. AUTH & ROLE HELPERS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_shopkeeper()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'shopkeeper'
  );
$$;

-- Public check so the signup page knows if initial shopkeeper setup is still open
CREATE OR REPLACE FUNCTION public.has_shopkeeper()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE role = 'shopkeeper'
  );
$$;

-- Normalize Indian/standard mobile digits to last 10 digits for matching
CREATE OR REPLACE FUNCTION public.normalize_mobile(raw_mobile TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT RIGHT(regexp_replace(COALESCE(raw_mobile, ''), '\D', '', 'g'), 10);
$$;

-- Handle new auth.users signup: create profile and link customer by mobile if applicable
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_role TEXT;
  assigned_role TEXT;
  user_name TEXT;
  user_mobile TEXT;
  shopkeeper_exists BOOLEAN;
BEGIN
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'shopkeeper')
    INTO shopkeeper_exists;

  requested_role := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');

  -- Allow shopkeeper signup ONLY if no shopkeeper exists yet (initial setup)
  IF requested_role = 'shopkeeper' AND NOT shopkeeper_exists THEN
    assigned_role := 'shopkeeper';
  ELSE
    assigned_role := 'customer';
  END IF;

  user_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1));
  user_mobile := NULLIF(trim(COALESCE(NEW.raw_user_meta_data->>'mobile', NEW.phone, '')), '');

  INSERT INTO public.profiles (id, role, full_name, phone)
  VALUES (NEW.id, assigned_role, user_name, user_mobile)
  ON CONFLICT (id) DO NOTHING;

  -- If customer and mobile is provided, link to existing customer record or create one
  IF assigned_role = 'customer' AND user_mobile IS NOT NULL THEN
    UPDATE public.customers
    SET profile_id = NEW.id
    WHERE profile_id IS NULL
      AND public.normalize_mobile(mobile) = public.normalize_mobile(user_mobile);

    IF NOT FOUND THEN
      INSERT INTO public.customers (profile_id, name, mobile)
      VALUES (NEW.id, user_name, user_mobile)
      ON CONFLICT (mobile) DO UPDATE
        SET profile_id = COALESCE(public.customers.profile_id, EXCLUDED.profile_id);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 6. ATOMIC KHATA ENTRY RPC (Snapshots current product prices)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_khata_entry(
  p_customer_id UUID,
  p_entry_date DATE,
  p_note TEXT,
  p_items JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entry_id UUID;
  v_total NUMERIC(10, 2) := 0;
  v_item JSONB;
  v_product RECORD;
  v_qty INTEGER;
  v_line_total NUMERIC(10, 2);
BEGIN
  IF NOT public.is_shopkeeper() THEN
    RAISE EXCEPTION 'Only shopkeepers can create khata entries';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one product item is required';
  END IF;

  -- Verify customer exists
  IF NOT EXISTS (SELECT 1 FROM public.customers WHERE id = p_customer_id) THEN
    RAISE EXCEPTION 'Customer not found';
  END IF;

  -- Insert entry header first with 0, then update total
  INSERT INTO public.khata_entries (customer_id, entry_date, total_amount, note, created_by)
  VALUES (p_customer_id, COALESCE(p_entry_date, CURRENT_DATE), 0, NULLIF(trim(p_note), ''), auth.uid())
  RETURNING id INTO v_entry_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Quantity must be greater than zero';
    END IF;

    SELECT id, name, price, is_active
      INTO v_product
      FROM public.products
      WHERE id = (v_item->>'product_id')::UUID;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found: %', v_item->>'product_id';
    END IF;

    IF NOT v_product.is_active THEN
      RAISE EXCEPTION 'Product "%" is inactive', v_product.name;
    END IF;

    v_line_total := (v_product.price * v_qty)::NUMERIC(10, 2);
    v_total := v_total + v_line_total;

    INSERT INTO public.entry_items (
      khata_entry_id,
      product_id,
      product_name,
      unit_price,
      quantity,
      line_total
    ) VALUES (
      v_entry_id,
      v_product.id,
      v_product.name,
      v_product.price,
      v_qty,
      v_line_total
    );
  END LOOP;

  UPDATE public.khata_entries
  SET total_amount = v_total
  WHERE id = v_entry_id;

  RETURN v_entry_id;
END;
$$;

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.khata_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entry_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "Users can view own profile or shopkeeper views all" ON public.profiles;
CREATE POLICY "Users can view own profile or shopkeeper views all"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_shopkeeper());

DROP POLICY IF EXISTS "Users can update own non-role fields" ON public.profiles;
CREATE POLICY "Users can update own non-role fields"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

-- Customers policies
DROP POLICY IF EXISTS "Shopkeeper full access to customers" ON public.customers;
CREATE POLICY "Shopkeeper full access to customers"
  ON public.customers FOR ALL
  USING (public.is_shopkeeper())
  WITH CHECK (public.is_shopkeeper());

DROP POLICY IF EXISTS "Customer can view own customer record" ON public.customers;
CREATE POLICY "Customer can view own customer record"
  ON public.customers FOR SELECT
  USING (profile_id = auth.uid());

-- Products policies
DROP POLICY IF EXISTS "Authenticated users can view products" ON public.products;
CREATE POLICY "Authenticated users can view products"
  ON public.products FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Shopkeeper full access to products" ON public.products;
CREATE POLICY "Shopkeeper full access to products"
  ON public.products FOR ALL
  USING (public.is_shopkeeper())
  WITH CHECK (public.is_shopkeeper());

-- Khata entries policies
DROP POLICY IF EXISTS "Shopkeeper full access to khata_entries" ON public.khata_entries;
CREATE POLICY "Shopkeeper full access to khata_entries"
  ON public.khata_entries FOR ALL
  USING (public.is_shopkeeper())
  WITH CHECK (public.is_shopkeeper());

DROP POLICY IF EXISTS "Customer can view own khata_entries" ON public.khata_entries;
CREATE POLICY "Customer can view own khata_entries"
  ON public.khata_entries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = khata_entries.customer_id
        AND c.profile_id = auth.uid()
    )
  );

-- Entry items policies
DROP POLICY IF EXISTS "Shopkeeper full access to entry_items" ON public.entry_items;
CREATE POLICY "Shopkeeper full access to entry_items"
  ON public.entry_items FOR ALL
  USING (public.is_shopkeeper())
  WITH CHECK (public.is_shopkeeper());

DROP POLICY IF EXISTS "Customer can view own entry_items" ON public.entry_items;
CREATE POLICY "Customer can view own entry_items"
  ON public.entry_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.khata_entries ke
      JOIN public.customers c ON c.id = ke.customer_id
      WHERE ke.id = entry_items.khata_entry_id
        AND c.profile_id = auth.uid()
    )
  );

-- Payments policies
DROP POLICY IF EXISTS "Shopkeeper full access to payments" ON public.payments;
CREATE POLICY "Shopkeeper full access to payments"
  ON public.payments FOR ALL
  USING (public.is_shopkeeper())
  WITH CHECK (public.is_shopkeeper());

DROP POLICY IF EXISTS "Customer can view own payments" ON public.payments;
CREATE POLICY "Customer can view own payments"
  ON public.payments FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.customers c
      WHERE c.id = payments.customer_id
        AND c.profile_id = auth.uid()
    )
  );

-- ============================================================================
-- 8. DEFAULT PRODUCTS SEED
-- ============================================================================

INSERT INTO public.products (name, price, is_active) VALUES
  ('Chai', 15.00, TRUE),
  ('Maggie', 40.00, TRUE),
  ('Paratha', 30.00, TRUE),
  ('Coffee', 20.00, TRUE),
  ('Cold Drink', 30.00, TRUE)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 9. GRANTS FOR SUPABASE ROLES (RLS still enforces row-level access)
-- ============================================================================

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
