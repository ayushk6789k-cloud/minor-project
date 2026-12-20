# Craftora — Digital Marketplace for Handcrafted Accessories

**Every Creation Has a Story.**

Craftora is a full-stack e-commerce marketplace built for Indian independent artisans, student creators, and small craft studios. It connects Customers, Sellers, and Administrators through a Supabase PostgreSQL backend, Supabase Authentication, Supabase Storage, and a secure Express API server.

**Payment Method:** Cash on Delivery (COD) only. No online payment gateways (Razorpay, Stripe, PayPal) are integrated.

---

## Features

- **Customer Module:** Registration, login, email verification, password reset, profile & avatar management, Indian delivery addresses (with 6-digit PIN validation), catalog search, category & price filtering, sorting, wishlist, stock-capped shopping bag, COD checkout, order tracking, order cancellation, and verified-purchaser reviews.
- **Seller Module:** Seller application form requiring admin approval, Seller Studio dashboard with sales analytics (Recharts), product creation/deletion, Supabase Storage image uploads, live inventory updates with low-stock notices, and seller-isolated multi-vendor order fulfillment.
- **Admin Module:** Protected admin console with marketplace analytics (monthly sales, top artisan studios), seller application approvals/rejections, user suspension/reactivation, product & review moderation, and COD payment status updates (`Pending` → `Paid` after delivery).
- **Security:** Supabase Row Level Security (RLS) across all 14 tables, `SECURITY DEFINER` role helpers, server-verified JWT Bearer auth on `/api/*`, server-side atomic `place_cod_order` RPC locking inventory `FOR UPDATE`, idempotency protection, and zero frontend privilege escalation.

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Zod, Recharts
- **Backend:** Express (`server.ts`), `@supabase/supabase-js`
- **Database & Services:** Supabase PostgreSQL, Supabase Auth, Supabase Storage

---

## Environment Setup

Copy `.env.example` to `.env` and fill in your Supabase project credentials:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key

# Server-side ONLY (never prefix with VITE_)
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-secret-key

APP_URL=http://localhost:3000
PORT=3000
```

> **Security Note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code or commit `.env` to GitHub.

---

## Supabase Database Setup

In your **Supabase Dashboard → SQL Editor**, execute these files in exact order:

1. `supabase/migrations/001_initial_schema.sql` — Creates all 14 tables (`profiles`, `categories`, `seller_applications`, `seller_stores`, `products`, `product_images`, `carts`, `cart_items`, `wishlists`, `addresses`, `orders`, `order_items`, `reviews`, `notifications`), constraints, and indexes.
2. `supabase/migrations/002_rls_and_storage.sql` — Enables Row Level Security on all 14 tables and creates Storage buckets (`product-images`, `seller-avatars`, `customer-avatars`) with scoped owner policies.
3. `supabase/migrations/003_functions_and_triggers.sql` — Creates the safe `handle_new_user()` trigger (always assigns `customer` role), review rating rollup trigger, `updated_at` triggers, and atomic `place_cod_order` RPC.
4. `supabase/seed.sql` — Seeds initial product categories.

---

## Creating the First Admin Account (Secure Process)

Public registration always assigns the `customer` role. To promote your first admin:

1. Register a normal account through the Craftora **Sign In / Register** screen and verify your email.
2. Run the following query in the **Supabase SQL Editor**:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'your-admin-email@example.com';
```

---

## Development & Build Commands

```bash
npm install
npm run dev      # Starts Express + Vite dev server on http://localhost:3000
npm run lint     # Runs TypeScript type checking
npm run build    # Builds Vite client + bundles Express server to dist/server.js
npm run start    # Runs production server
```
