-- =============================================================================
-- CRAFTORA — Migration 002: Row Level Security (RLS) & Storage Policies
-- =============================================================================

-- Security Definer Helpers (prevent recursive RLS evaluation)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND is_suspended = FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_approved_seller()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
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
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.seller_stores WHERE owner_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.my_is_suspended()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT is_suspended FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

-- Enable RLS on ALL 14 tables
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

-- 1. PROFILES
CREATE POLICY "profiles_select_self_or_admin"
  ON public.profiles FOR SELECT
  USING (id = auth.uid() OR public.is_admin());

-- Prevent privilege escalation: users cannot update their own role or suspension flag
CREATE POLICY "profiles_update_self_safe"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = public.my_role()
    AND is_suspended = public.my_is_suspended()
  );

CREATE POLICY "profiles_admin_update"
  ON public.profiles FOR UPDATE
  USING (public.is_admin());

-- 2. CATEGORIES
CREATE POLICY "categories_public_read"
  ON public.categories FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "categories_admin_all"
  ON public.categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 3. SELLER APPLICATIONS
CREATE POLICY "seller_apps_select_own_or_admin"
  ON public.seller_applications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "seller_apps_insert_own_pending"
  ON public.seller_applications FOR INSERT
  WITH CHECK (user_id = auth.uid() AND status = 'Pending');

CREATE POLICY "seller_apps_admin_update"
  ON public.seller_applications FOR UPDATE
  USING (public.is_admin());

-- 4. SELLER STORES
CREATE POLICY "seller_stores_public_read"
  ON public.seller_stores FOR SELECT
  USING ((is_verified = TRUE AND is_suspended = FALSE) OR owner_id = auth.uid() OR public.is_admin());

CREATE POLICY "seller_stores_owner_update"
  ON public.seller_stores FOR UPDATE
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

CREATE POLICY "seller_stores_admin_insert"
  ON public.seller_stores FOR INSERT
  WITH CHECK (public.is_admin());

-- 5. PRODUCTS
CREATE POLICY "products_public_read_active"
  ON public.products FOR SELECT
  USING (
    (status IN ('active', 'out_of_stock') AND EXISTS (
      SELECT 1 FROM public.seller_stores s
      WHERE s.id = store_id AND s.is_verified = TRUE AND s.is_suspended = FALSE
    ))
    OR seller_id = auth.uid()
    OR public.is_admin()
  );

CREATE POLICY "products_seller_insert"
  ON public.products FOR INSERT
  WITH CHECK (
    public.is_approved_seller()
    AND seller_id = auth.uid()
    AND store_id = public.my_store_id()
  );

CREATE POLICY "products_seller_update"
  ON public.products FOR UPDATE
  USING (seller_id = auth.uid() OR public.is_admin())
  WITH CHECK (seller_id = auth.uid() OR public.is_admin());

CREATE POLICY "products_seller_delete"
  ON public.products FOR DELETE
  USING (seller_id = auth.uid() OR public.is_admin());

-- 6. PRODUCT IMAGES
CREATE POLICY "product_images_public_read"
  ON public.product_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id
        AND (p.status IN ('active', 'out_of_stock') OR p.seller_id = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY "product_images_seller_manage"
  ON public.product_images FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND (p.seller_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND (p.seller_id = auth.uid() OR public.is_admin())
    )
  );

-- 7. CARTS & 8. CART ITEMS
CREATE POLICY "carts_own"
  ON public.carts FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "cart_items_own"
  ON public.cart_items FOR ALL
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()));

-- 9. WISHLISTS
CREATE POLICY "wishlists_own"
  ON public.wishlists FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- 10. ADDRESSES
CREATE POLICY "addresses_own"
  ON public.addresses FOR ALL
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid());

-- 11. ORDERS (Customers read own; creation goes strictly through place_cod_order RPC / server API)
CREATE POLICY "orders_select_customer_or_admin"
  ON public.orders FOR SELECT
  USING (
    customer_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.order_items oi
      WHERE oi.order_id = id AND oi.seller_id = auth.uid()
    )
  );

CREATE POLICY "orders_admin_update"
  ON public.orders FOR UPDATE
  USING (public.is_admin());

-- 12. ORDER ITEMS
CREATE POLICY "order_items_select_authorized"
  ON public.order_items FOR SELECT
  USING (
    seller_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.customer_id = auth.uid()
    )
  );

CREATE POLICY "order_items_seller_update_fulfillment"
  ON public.order_items FOR UPDATE
  USING (seller_id = auth.uid() OR public.is_admin())
  WITH CHECK (seller_id = auth.uid() OR public.is_admin());

-- 13. REVIEWS
CREATE POLICY "reviews_public_read_visible"
  ON public.reviews FOR SELECT
  USING (is_visible = TRUE OR customer_id = auth.uid() OR public.is_admin());

CREATE POLICY "reviews_verified_buyer_insert"
  ON public.reviews FOR INSERT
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

CREATE POLICY "reviews_admin_manage"
  ON public.reviews FOR ALL
  USING (public.is_admin());

-- 14. NOTIFICATIONS
CREATE POLICY "notifications_own_read_update"
  ON public.notifications FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "notifications_own_mark_read"
  ON public.notifications FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- =============================================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- Run after creating tables in Supabase SQL Editor
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('seller-avatars', 'seller-avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('customer-avatars', 'customer-avatars', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Product images: public read, approved sellers write within their own folder (<user_id>/...)
CREATE POLICY "storage_product_images_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'product-images');

CREATE POLICY "storage_product_images_upload"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'product-images'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_approved_seller()
  );

CREATE POLICY "storage_product_images_delete"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'product-images'
    AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin())
  );

-- Seller avatars
CREATE POLICY "storage_seller_avatars_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'seller-avatars');

CREATE POLICY "storage_seller_avatars_write"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'seller-avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Customer avatars
CREATE POLICY "storage_customer_avatars_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'customer-avatars');

CREATE POLICY "storage_customer_avatars_write"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'customer-avatars'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
