# Craftora — Development Status

## Completed Modules

- [x] **Design System & Brand Identity:** Warm ivory/cream surfaces, espresso brown typography, burgundy & antique gold accents, Cormorant Garamond + DM Sans + JetBrains Mono typography, bespoke generated product/hero photography.
- [x] **Supabase SQL Schema (`supabase/migrations/`):** All 14 required PostgreSQL tables with foreign keys, constraints, indexes, and multi-seller `order_items` fulfillment architecture.
- [x] **Row Level Security & Storage Policies:** RLS policies for all 14 tables, `is_admin()` / `is_approved_seller()` helpers, and Storage bucket policies for `product-images`, `seller-avatars`, and `customer-avatars`.
- [x] **Transactional COD RPC (`place_cod_order`):** Row-level locking (`FOR UPDATE`), server-side price & shipping calculation, negative-stock prevention, idempotency key check, cart clearing, and seller/customer notifications.
- [x] **Backend API Server (`server.ts`):** Express API routes with Supabase JWT verification, RBAC checks, `/api/products`, `/api/orders/cod`, `/api/orders/:id/cancel`, `/api/seller/apply`, `/api/seller/order-items/:itemId/status`, and `/api/admin/*`.
- [x] **Customer Module:** Home, Shop with search/category/price/sort filters, Product Detail Page with gallery & verified reviews, Artisans directory, Wishlist, Shopping Bag drawer, COD Checkout, Account (Profile, Password, Addresses, Orders, Notifications).
- [x] **Seller Module:** Seller Application form with logo upload, Seller Studio dashboard with analytics chart, product creation with Supabase Storage upload, inventory updates, low-stock alerts, and fulfillment status updates.
- [x] **Admin Module:** Marketplace analytics charts, seller application approve/reject workflow, user suspension, product & review moderation, and COD payment status control.

## Required Manual Setup Before Live Production

1. Create a Supabase project and populate `.env` using `.env.example`.
2. Execute the 3 SQL migration files and `supabase/seed.sql` in the Supabase SQL Editor.
3. Enable Email Auth in Supabase Authentication settings.
4. Register your first account and promote it to `admin` via SQL (see `README.md`).

## Known Behavior in Unconfigured Preview Mode

- When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not yet set in `.env`, Craftora displays a clearly labeled **local catalog preview** using the bespoke generated imagery so the storefront layout, search, filtering, cart, and COD checkout math remain inspectable. Persistent accounts, orders, Storage uploads, Seller Studio CRUD, and Admin actions activate automatically once Supabase credentials are provided.
