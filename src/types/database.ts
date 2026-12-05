export type UserRole = "shopkeeper" | "customer";

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  profile_id: string | null;
  name: string;
  mobile: string;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerBalance {
  customer_id: string;
  profile_id: string | null;
  name: string;
  mobile: string;
  notes: string | null;
  created_at: string;
  total_purchases: number;
  total_payments: number;
  outstanding_balance: number;
}

export interface Product {
  id: string;
  name: string;
  price: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface EntryItem {
  id: string;
  khata_entry_id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  created_at: string;
}

export interface KhataEntry {
  id: string;
  customer_id: string;
  entry_date: string;
  total_amount: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
  entry_items?: EntryItem[];
  customers?: Pick<Customer, "id" | "name" | "mobile"> | null;
}

export interface Payment {
  id: string;
  customer_id: string;
  amount: number;
  payment_date: string;
  payment_mode: "cash" | "upi" | "card" | "other";
  note: string | null;
  created_by: string | null;
  created_at: string;
  customers?: Pick<Customer, "id" | "name" | "mobile"> | null;
}
