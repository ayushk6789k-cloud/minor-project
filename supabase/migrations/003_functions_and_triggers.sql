-- =============================================================================
-- CRAFTORA — Migration 003: Auth Triggers, Rating Rollups & Atomic COD Order RPC
-- =============================================================================

-- Updated-at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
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

-- New Auth user trigger: ALWAYS assigns 'customer' role (ignores client metadata!)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

-- Review Rating Rollup Trigger
CREATE OR REPLACE FUNCTION public.recompute_product_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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

-- =============================================================================
-- ATOMIC CASH ON DELIVERY ORDER CREATION RPC
-- Prevents race conditions, negative stock, price tampering, and duplicate orders
-- =============================================================================
CREATE OR REPLACE FUNCTION public.place_cod_order(
  p_customer_id UUID,
  p_address_id UUID,
  p_items JSONB,
  p_customer_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
  -- 1. Idempotency check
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

  -- 2. Verify customer owns address
  SELECT * INTO v_address
  FROM public.addresses
  WHERE id = p_address_id AND user_id = p_customer_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected delivery address was not found.';
  END IF;

  IF jsonb_array_length(COALESCE(p_items, '[]'::jsonb)) = 0 THEN
    RAISE EXCEPTION 'Your shopping bag is empty.';
  END IF;

  -- 3. First pass: lock products FOR UPDATE, verify stock & calculate server-side subtotal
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

  -- Free delivery across India on orders >= ₹1,499; otherwise ₹99 flat shipping
  IF v_subtotal >= 1499 THEN
    v_delivery := 0;
  ELSE
    v_delivery := 99;
  END IF;

  v_total := v_subtotal + v_delivery;
  v_order_number := 'CR-' || to_char(NOW(), 'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 5));

  -- 4. Create parent order (COD ONLY, payment_status ALWAYS 'Pending')
  INSERT INTO public.orders (
    order_number, customer_id, address_id, delivery_address_snapshot,
    subtotal, delivery_charge, total_amount,
    payment_method, payment_status, order_status,
    customer_notes, idempotency_key
  )
  VALUES (
    v_order_number,
    p_customer_id,
    v_address.id,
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
    v_subtotal,
    v_delivery,
    v_total,
    'COD',
    'Pending',
    'Pending',
    p_customer_notes,
    p_idempotency_key
  )
  RETURNING id INTO v_order_id;

  -- 5. Second pass: insert order_items snapshots, deduct stock, trigger notifications
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'quantity')::INTEGER;

    SELECT p.*, s.store_name
    INTO v_product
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

    -- Safely decrement stock & mark out_of_stock when it hits zero
    UPDATE public.products
    SET
      stock_quantity = stock_quantity - v_qty,
      status = CASE WHEN stock_quantity - v_qty = 0 THEN 'out_of_stock' ELSE status END
    WHERE id = v_product.id;

    -- Notify seller of new order
    INSERT INTO public.notifications (user_id, type, title, message, reference_id)
    VALUES (
      v_product.seller_id,
      'new_seller_order',
      'New COD order received',
      format('%s × %s ordered under %s.', v_qty, v_product.name, v_order_number),
      v_order_id::text
    );

    -- Low-stock alert
    IF (v_product.stock_quantity - v_qty) <= v_product.low_stock_threshold THEN
      INSERT INTO public.notifications (user_id, type, title, message, reference_id)
      VALUES (
        v_product.seller_id,
        'low_stock',
        'Low inventory alert',
        format('"%s" has %s piece(s) remaining.', v_product.name, GREATEST(0, v_product.stock_quantity - v_qty)),
        v_product.id::text
      );
    END IF;
  END LOOP;

  -- 6. Clear customer's cart items
  DELETE FROM public.cart_items
  WHERE cart_id IN (SELECT id FROM public.carts WHERE user_id = p_customer_id);

  -- 7. Notify customer
  INSERT INTO public.notifications (user_id, type, title, message, reference_id)
  VALUES (
    p_customer_id,
    'order_placed',
    'Order confirmed (Cash on Delivery)',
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
