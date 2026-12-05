# Chai Khata — Simple Digital Khata Portal

A clean, mobile-first Digital Khata Management System built for small shopkeepers, tea stalls, and local cafes using **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase (PostgreSQL + Auth + RLS)**.

---

## Features

### Shopkeeper (Admin)
- **Dashboard**: Total customers, today's sales, total outstanding balance, recent transactions, and pending balances.
- **Customer Management**: Add, edit, search, and delete customers; view individual customer khatas.
- **Product Management**: Add, edit prices, activate/deactivate, and delete products (seeded with Chai ₹15, Maggie ₹40, Paratha ₹30, Coffee ₹20, Cold Drink ₹30).
- **Daily Khata Entry**: Tap products to add quantities, automatic item-wise and bill totals, previous & updated balance calculation. Snapshots product prices at purchase time so future price edits never alter past bills.
- **Payment Management**: Record Cash/UPI/Card payments with dates and notes; balances are automatically derived from purchases minus payments.
- **WhatsApp Bill Integration**: One-click **"Send Bill on WhatsApp"** (`wa.me` click-to-chat) with itemized bill, today's total, previous balance, and final outstanding balance.

### Customer Portal
- Secure login restricted to the customer's own account via Supabase Row Level Security (RLS).
- View current outstanding balance, total purchases, total payments, date-wise purchase history with item details, and payment history.

---

## Tech Stack
- **Framework**: Next.js 16 (App Router) + TypeScript
- **Styling**: Tailwind CSS
- **Database & Auth**: Supabase PostgreSQL + Supabase Auth + Row Level Security (RLS)
- **Deployment**: Vercel ready

---

## Setup Instructions

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Arnav-Sharma437/Chai-Khata.git
cd Chai-Khata
npm install
```

### 2. Configure Supabase Database
1. Create a new project in [Supabase](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard.
3. Copy and run the contents of [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql).
   - This creates `profiles`, `customers`, `products`, `khata_entries`, `entry_items`, `payments`, the `customer_balances` view, `create_khata_entry` RPC, auth triggers, RLS policies, and default products.

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase credentials:
```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_SHOP_NAME=Chai Khata
```

### 4. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 5. Initial Shopkeeper & Customer Setup
1. Visit `/signup` — when no shopkeeper exists yet, you can select **Shopkeeper (Admin)** to create the shopkeeper account.
2. Once a shopkeeper exists, `/signup` registers **Customer** accounts only.
3. When a customer signs up using the **same 10-digit mobile number** added by the shopkeeper, their auth profile is automatically linked to their existing khata!

---

## Vercel Deployment
1. Push your code to GitHub.
2. Import the repository in [Vercel](https://vercel.com).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SHOP_NAME` in Vercel Project Settings → Environment Variables.
4. Deploy.
