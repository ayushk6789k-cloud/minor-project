-- =============================================================================
-- CRAFTORA — COMPLETE ALL-IN-ONE SUPABASE SETUP SCRIPT (IDEMPOTENT)
-- Paste this ENTIRE file into Supabase Dashboard → SQL Editor → Run.
-- Safe to run once or re-run safely.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- PART 1: CORE TABLES (14 Required Tables)
-- =============================================================================

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL CHECK (char_length(full_name) >= 2),
  phone TEXT,
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'customer'
    CHECK (role IN ('customer', 'seller', 'admin')),
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- 2. CATEGORIES
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_categories_slug ON public.categories(slug);

-- 3. SELLER APPLICATIONS
CREATE TABLE IF NOT EXISTS public.seller_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  applicant_name TEXT NOT NULL,
  store_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  craft_specialty TEXT NOT NULL,
  store_description TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  address TEXT NOT NULL,
  logo_url TEXT,
  portfolio_note TEXT,
  status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_seller_apps_user ON public.seller_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_seller_apps_status ON public.seller_applications(status);

-- 4. SELLER STORES
CREATE TABLE IF NOT EXISTS public.seller_stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  store_name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  craft_specialty TEXT NOT NULL,
  description TEXT NOT NULL,
  logo_url TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  phone TEXT NOT NULL,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_seller_stores_owner ON public.seller_stores(owner_id);
CREATE INDEX IF NOT EXISTS idx_seller_stores_slug ON public.seller_stores(slug);

-- 5. PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.seller_stores(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL CHECK (char_length(name) >= 3),
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  materials TEXT,
  origin_city TEXT,
  price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('draft', 'active', 'inactive', 'rejected', 'out_of_stock')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  average_rating NUMERIC(3, 2) NOT NULL DEFAULT 0.00 CHECK (average_rating >= 0 AND average_rating <= 5),
  review_count INTEGER NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_store ON public.products(store_id);
CREATE INDEX IF NOT EXISTS idx_products_seller ON public.products(seller_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_products_price ON public.products(price);
CREATE INDEX IF NOT EXISTS idx_products_created ON public.products(created_at DESC);

-- 6. PRODUCT IMAGES
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  alt_text TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_product_images_product ON public.product_images(product_id);

-- 7. CARTS
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. CART ITEMS
CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cart_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON public.cart_items(cart_id);

-- 9. WISHLISTS
CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_wishlists_user ON public.wishlists(user_id);

-- 10. ADDRESSES
CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL CHECK (char_length(phone) >= 10),
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  landmark TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_addresses_user ON public.addresses(user_id);

-- 11. ORDERS (COD ONLY)
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  address_id UUID REFERENCES public.addresses(id) ON DELETE SET NULL,
  delivery_address_snapshot JSONB NOT NULL,
  subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
  delivery_charge NUMERIC(10, 2) NOT NULL DEFAULT 0.00 CHECK (delivery_charge >= 0),
  total_amount NUMERIC(10, 2) NOT NULL CHECK (total_amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'COD' CHECK (payment_method = 'COD'),
  payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Paid')),
  order_status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (order_status IN ('Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled')),
  customer_notes TEXT,
  idempotency_key TEXT UNIQUE,
  paid_at TIMESTAMPTZ,
  paid_updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(order_status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON public.orders(created_at DESC);

-- 12. ORDER ITEMS
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  store_id UUID NOT NULL REFERENCES public.seller_stores(id) ON DELETE RESTRICT,
  store_name_snapshot TEXT NOT NULL,
  product_name_snapshot TEXT NOT NULL,
  product_image_snapshot TEXT,
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price > 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total NUMERIC(10, 2) NOT NULL CHECK (line_total > 0),
  fulfillment_status TEXT NOT NULL DEFAULT 'Pending'
    CHECK (fulfillment_status IN ('Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled')),
  seller_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_seller ON public.order_items(seller_id);
CREATE INDEX IF NOT EXISTS idx_order_items_store ON public.order_items(store_id);
CREATE INDEX IF NOT EXISTS idx_order_items_status ON public.order_items(fulfillment_status);

-- 13. REVIEWS
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT,
  comment TEXT NOT NULL CHECK (char_length(comment) >= 5),
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, customer_id, order_id)
);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON public.reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_reviews_customer ON public.reviews(customer_id);

-- 14. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'order_placed', 'order_status', 'seller_application',
    'seller_decision', 'new_seller_order', 'low_stock', 'system'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  reference_id TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, is_read, created_at DESC);

-- =============================================================================
-- PART 2: SECURITY DEFINER HELPERS & ROW LEVEL SECURITY (RLS)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_suspended = FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_seller()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.seller_stores s ON s.owner_id = p.id
    WHERE p.id = auth.uid()
      AND p.role IN ('seller', 'admin')
      AND p.is_suspended = FALSE
      AND s.is_suspended = FALSE
      AND s.is_verified = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.my_store_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.seller_stores WHERE owner_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.my_role()
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.my_is_suspended()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT is_suspended FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS "profiles_select_self_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_self_or_admin" ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_self_safe" ON public.profiles;
CREATE POLICY "profiles_update_self_safe" ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = public.my_role() AND is_suspended = public.my_is_suspended());

DROP POLICY IF EXISTS "profiles_admin_update" ON public.profiles;
CREATE POLICY "profiles_admin_update" ON public.profiles FOR UPDATE
  USING (public.is_admin());

-- Categories
DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "categories_admin_all" ON public.categories;
CREATE POLICY "categories_admin_all" ON public.categories FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Seller applications
DROP POLICY IF EXISTS "seller_apps_select_own_or_admin" ON public.seller_applications;
CREATE POLICY "seller_apps_select_own_or_admin" ON public.seller_applications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "seller_apps_insert_own_pending" ON public.seller_applications;
CREATE POLICY "seller_apps_insert_own_pending" ON public.seller_applications FOR INSERT
  WITH CHECK (user_id = auth.uid() AND status = 'Pending');

DROP POLICY IF EXISTS "seller_apps_admin_update" ON public.seller_applications;
CREATE POLICY "seller_apps_admin_update" ON public.seller_applications FOR UPDATE
  USING (public.is_admin());

-- Seller stores
DROP POLICY IF EXISTS "seller_stores_public_read" ON public.seller_stores;
CREATE POLICY "seller_stores_public_read" ON public.seller_stores FOR SELECT
  USING ((is_verified = TRUE AND is_suspended = FALSE) OR owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "seller_stores_owner_update" ON public.seller_stores;
CREATE POLICY "seller_stores_owner_update" ON public.seller_stores FOR UPDATE
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "seller_stores_admin_insert" ON public.seller_stores;
CREATE POLICY "seller_stores_admin_insert" ON public.seller_stores FOR INSERT
  WITH CHECK (public.is_admin());

-- Products
DROP POLICY IF EXISTS "products_public_read_active" ON public.products;
CREATE POLICY "products_public_read_active" ON public.products FOR SELECT
  USING (
    (status IN ('active', 'out_of_stock') AND EXISTS (
      SELECT 1 FROM public.seller_stores s
      WHERE s.id = store_id AND s.is_verified = TRUE AND s.is_suspended = FALSE
    ))
    OR seller_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS "products_seller_insert" ON public.products;
CREATE POLICY "products_seller_insert" ON public.products FOR INSERT
  WITH CHECK (public.is_approved_seller() AND seller_id = auth.uid() AND store_id = public.my_store_id());

DROP POLICY IF EXISTS "products_seller_update" ON public.products;
CREATE POLICY "products_seller_update" ON public.products FOR UPDATE
  USING (seller_id = auth.uid() OR public.is_admin())
  WITH CHECK (seller_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "products_seller_delete" ON public.products;
CREATE POLICY "products_seller_delete" ON public.products FOR DELETE
  USING (seller_id = auth.uid() OR public.is_admin());

-- Product images
DROP POLICY IF EXISTS "product_images_public_read" ON public.product_images;
CREATE POLICY "product_images_public_read" ON public.product_images FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_id
      AND (p.status IN ('active', 'out_of_stock') OR p.seller_id = auth.uid() OR public.is_admin())
  ));

DROP POLICY IF EXISTS "product_images_seller_manage" ON public.product_images;
CREATE POLICY "product_images_seller_manage" ON public.product_images FOR ALL
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND (p.seller_id = auth.uid() OR public.is_admin())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND (p.seller_id = auth.uid() OR public.is_admin())));

-- Carts, Cart Items, Wishlists, Addresses
DROP POLICY IF EXISTS "carts_own" ON public.carts;
CREATE POLICY "carts_own" ON public.carts FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "cart_items_own" ON public.cart_items;
CREATE POLICY "cart_items_own" ON public.cart_items FOR ALL
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()));

DROP POLICY IF EXISTS "wishlists_own" ON public.wishlists;
CREATE POLICY "wishlists_own" ON public.wishlists FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "addresses_own" ON public.addresses;
CREATE POLICY "addresses_own" ON public.addresses FOR ALL
  USING (user_id = auth.uid() OR public.is_admin()) WITH CHECK (user_id = auth.uid());

-- Orders & Order Items
DROP POLICY IF EXISTS "orders_select_customer_or_admin" ON public.orders;
CREATE POLICY "orders_select_customer_or_admin" ON public.orders FOR SELECT
  USING (
    customer_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.order_items oi WHERE oi.order_id = id AND oi.seller_id = auth.uid())
  );

DROP POLICY IF EXISTS "orders_admin_update" ON public.orders;
CREATE POLICY "orders_admin_update" ON public.orders FOR UPDATE
  USING (public.is_admin());

DROP POLICY IF EXISTS "order_items_select_authorized" ON public.order_items;
CREATE POLICY "order_items_select_authorized" ON public.order_items FOR SELECT
  USING (
    seller_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
  );

DROP POLICY IF EXISTS "order_items_seller_update_fulfillment" ON public.order_items;
CREATE POLICY "order_items_seller_update_fulfillment" ON public.order_items FOR UPDATE
  USING (seller_id = auth.uid() OR public.is_admin())
  WITH CHECK (seller_id = auth.uid() OR public.is_admin());

-- Reviews
DROP POLICY IF EXISTS "reviews_public_read_visible" ON public.reviews;
CREATE POLICY "reviews_public_read_visible" ON public.reviews FOR SELECT
  USING (is_visible = TRUE OR customer_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "reviews_verified_buyer_insert" ON public.reviews;
CREATE POLICY "reviews_verified_buyer_insert" ON public.reviews FOR INSERT
  WITH CHECK (
    customer_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.order_items oi ON oi.order_id = o.id
      WHERE o.id = order_id
        AND o.customer_id = auth.uid()
        AND oi.product_id = product_id
        AND oi.fulfillment_status IN ('Delivered', 'Confirmed', 'Processing', 'Shipped')
    )
  );

DROP POLICY IF EXISTS "reviews_admin_manage" ON public.reviews;
CREATE POLICY "reviews_admin_manage" ON public.reviews FOR ALL
  USING (public.is_admin());

-- Notifications
DROP POLICY IF EXISTS "notifications_own_read_update" ON public.notifications;
CREATE POLICY "notifications_own_read_update" ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "notifications_own_mark_read" ON public.notifications;
CREATE POLICY "notifications_own_mark_read" ON public.notifications FOR UPDATE
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- =============================================================================
-- PART 3: SUPABASE STORAGE BUCKETS & POLICIES
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('seller-avatars', 'seller-avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('customer-avatars', 'customer-avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "storage_product_images_read" ON storage.objects;
CREATE POLICY "storage_product_images_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "storage_product_images_upload" ON storage.objects;
CREATE POLICY "storage_product_images_upload" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'product-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_approved_seller()
  );

DROP POLICY IF EXISTS "storage_product_images_delete" ON storage.objects;
CREATE POLICY "storage_product_images_delete" ON storage.objects FOR DELETE
  USING (bucket_id = 'product-images' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin()));

DROP POLICY IF EXISTS "storage_seller_avatars_read" ON storage.objects;
CREATE POLICY "storage_seller_avatars_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'seller-avatars');

DROP POLICY IF EXISTS "storage_seller_avatars_write" ON storage.objects;
CREATE POLICY "storage_seller_avatars_write" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'seller-avatars' AND auth.role() = 'authenticated' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "storage_customer_avatars_read" ON storage.objects;
CREATE POLICY "storage_customer_avatars_read" ON storage.objects FOR SELECT
  USING (bucket_id = 'customer-avatars');

DROP POLICY IF EXISTS "storage_customer_avatars_write" ON storage.objects;
CREATE POLICY "storage_customer_avatars_write" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'customer-avatars' AND auth.role() = 'authenticated' AND (storage.foldername(name))[1] = auth.uid()::text);

-- =============================================================================
-- PART 4: TRIGGERS & ATOMIC COD ORDER RPC
-- =============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'categories', 'seller_applications', 'seller_stores',
    'products', 'carts', 'cart_items', 'addresses', 'orders', 'order_items', 'reviews'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();', tbl, tbl);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.carts (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.recompute_product_rating()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  target_product UUID;
BEGIN
  target_product := COALESCE(NEW.product_id, OLD.product_id);
  UPDATE public.products p
  SET
    average_rating = COALESCE((
      SELECT ROUND(AVG(r.rating)::numeric, 2)
      FROM public.reviews r
      WHERE r.product_id = target_product AND r.is_visible = TRUE
    ), 0.00),
    review_count = (
      SELECT COUNT(*)
      FROM public.reviews r
      WHERE r.product_id = target_product AND r.is_visible = TRUE
    )
  WHERE p.id = target_product;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_reviews_rating_rollup ON public.reviews;
CREATE TRIGGER trg_reviews_rating_rollup
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.recompute_product_rating();

CREATE OR REPLACE FUNCTION public.place_cod_order(
  p_customer_id UUID,
  p_address_id UUID,
  p_items JSONB,
  p_customer_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_existing_order public.orders%ROWTYPE;
  v_address public.addresses%ROWTYPE;
  v_subtotal NUMERIC(10, 2) := 0;
  v_delivery NUMERIC(10, 2) := 0;
  v_total NUMERIC(10, 2) := 0;
  v_order_id UUID;
  v_order_number TEXT;
  v_item JSONB;
  v_product RECORD;
  v_qty INTEGER;
  v_line_total NUMERIC(10, 2);
  v_primary_img TEXT;
BEGIN
  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_existing_order FROM public.orders WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'order_id', v_existing_order.id,
        'order_number', v_existing_order.order_number,
        'total_amount', v_existing_order.total_amount,
        'duplicate', TRUE
      );
    END IF;
  END IF;

  SELECT * INTO v_address FROM public.addresses WHERE id = p_address_id AND user_id = p_customer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected delivery address was not found.';
  END IF;

  IF jsonb_array_length(COALESCE(p_items, '[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'Your shopping bag is empty.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Invalid item quantity.';
    END IF;

    SELECT p.*, s.store_name, s.is_verified, s.is_suspended
    INTO v_product
    FROM public.products p
    JOIN public.seller_stores s ON s.id = p.store_id
    WHERE p.id = (v_item->>'product_id')::UUID
    FOR UPDATE OF p;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'One of the requested products is no longer available.';
    END IF;

    IF v_product.status <> 'active' OR NOT v_product.is_verified OR v_product.is_suspended THEN
      RAISE EXCEPTION 'Product "%" is currently unavailable.', v_product.name;
    END IF;

    IF v_product.stock_quantity < v_qty THEN
      RAISE EXCEPTION 'Only % unit(s) available for "%".', v_product.stock_quantity, v_product.name;
    END IF;

    v_subtotal := v_subtotal + (v_product.price * v_qty);
  END LOOP;

  IF v_subtotal >= 1499 THEN
    v_delivery := 0;
  ELSE
    v_delivery := 99;
  END IF;

  v_total := v_subtotal + v_delivery;
  v_order_number := 'CR-' || to_char(NOW(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));

  INSERT INTO public.orders (
    order_number, customer_id, address_id, delivery_address_snapshot,
    subtotal, delivery_charge, total_amount,
    payment_method, payment_status, order_status,
    customer_notes, idempotency_key
  )
  VALUES (
    v_order_number, p_customer_id, v_address.id,
    jsonb_build_object(
      'label', v_address.label,
      'recipient_name', v_address.recipient_name,
      'phone', v_address.phone,
      'address_line1', v_address.address_line1,
      'address_line2', v_address.address_line2,
      'landmark', v_address.landmark,
      'city', v_address.city,
      'state', v_address.state,
      'pincode', v_address.pincode
    ),
    v_subtotal, v_delivery, v_total,
    'COD', 'Pending', 'Pending',
    p_customer_notes, p_idempotency_key
  )
  RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;
    SELECT p.*, s.store_name INTO v_product
    FROM public.products p
    JOIN public.seller_stores s ON s.id = p.store_id
    WHERE p.id = (v_item->>'product_id')::UUID;

    SELECT image_url INTO v_primary_img
    FROM public.product_images
    WHERE product_id = v_product.id
    ORDER BY is_primary DESC, sort_order ASC
    LIMIT 1;

    v_line_total := v_product.price * v_qty;

    INSERT INTO public.order_items (
      order_id, product_id, seller_id, store_id, store_name_snapshot,
      product_name_snapshot, product_image_snapshot,
      unit_price, quantity, line_total, fulfillment_status
    )
    VALUES (
      v_order_id, v_product.id, v_product.seller_id, v_product.store_id, v_product.store_name,
      v_product.name, v_primary_img,
      v_product.price, v_qty, v_line_total, 'Pending'
    );

    UPDATE public.products
    SET
      stock_quantity = stock_quantity - v_qty,
      status = CASE WHEN stock_quantity - v_qty = 0 THEN 'out_of_stock' ELSE status END
    WHERE id = v_product.id;

    INSERT INTO public.notifications (user_id, type, title, message, reference_id)
    VALUES (
      v_product.seller_id, 'new_seller_order', 'New COD order received',
      format('%s × %s ordered under %s.', v_qty, v_product.name, v_order_number),
      v_order_id::text
    );

    IF (v_product.stock_quantity - v_qty) <= v_product.low_stock_threshold THEN
      INSERT INTO public.notifications (user_id, type, title, message, reference_id)
      VALUES (
        v_product.seller_id, 'low_stock', 'Low inventory alert',
        format('"%s" has %s piece(s) remaining.', v_product.name, GREATEST(0, v_product.stock_quantity - v_qty)),
        v_product.id::text
      );
    END IF;
  END LOOP;

  DELETE FROM public.cart_items
  WHERE cart_id IN (SELECT id FROM public.carts WHERE user_id = p_customer_id);

  INSERT INTO public.notifications (user_id, type, title, message, reference_id)
  VALUES (
    p_customer_id, 'order_placed', 'Order confirmed (Cash on Delivery)',
    format('Your order %s for ₹%s has been placed. Pay cash upon delivery.', v_order_number, v_total),
    v_order_id::text
  );

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'subtotal', v_subtotal,
    'delivery_charge', v_delivery,
    'total_amount', v_total,
    'payment_method', 'COD',
    'payment_status', 'Pending',
    'order_status', 'Pending'
  );
END;
$$;

-- =============================================================================
-- PART 5: SEED INITIAL PRODUCT CATEGORIES
-- =============================================================================

INSERT INTO public.categories (name, slug, description, sort_order, is_active)
VALUES
  ('Earrings', 'earrings', 'Antique brass jhumkas, chandbalis, terracotta drops, and pearl studs.', 1, TRUE),
  ('Necklaces', 'necklaces', 'Layered freshwater pearls, coin pendants, and hand-carved chokers.', 2, TRUE),
  ('Bracelets', 'bracelets', 'Terracotta bead stacks, hammered cuffs, and semi-precious gemstone bands.', 3, TRUE),
  ('Handmade Bags', 'bags', 'Vegetable-tanned leather crossbody bags, handloom totes, and cane clutches.', 4, TRUE),
  ('Hair Accessories', 'hair-accessories', 'Botanical resin claws, raw silk bows, and hand-forged brass pins.', 5, TRUE),
  ('Keychains & Charms', 'keychains', 'Macrame bag charms, painted wood tassels, and stamped brass key fobs.', 6, TRUE),
  ('Handmade Gifts', 'gifts', 'Curated keepsake boxes and festive artisan gift hampers.', 7, TRUE),
  ('Other Accessories', 'other', 'Small-batch brooches, eyeglass cords, and heritage textile accents.', 8, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- =============================================================================
-- PART 6: PROMOTE ADMIN ACCOUNT (Safe if run before or after signup)
-- Note: Re-run this single UPDATE statement after signing up with
--       princekaler7986@gmail.com if the account does not exist yet!
-- =============================================================================
UPDATE public.profiles
SET role = 'admin'
WHERE lower(email) = 'princekaler7986@gmail.com';
