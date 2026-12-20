-- =============================================================================
-- CRAFTORA — Development Seed Data
-- Run AFTER running migrations 001, 002, and 003 in Supabase SQL Editor.
-- Note: Categories can be seeded immediately. Seller stores and products require
-- real Supabase Auth user UUIDs (do not create fake auth records in SQL).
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

-- -----------------------------------------------------------------------------
-- HOW TO PROMOTE YOUR FIRST ADMIN ACCOUNT (SECURE PROCESS)
-- 1. Register normally via Craftora Sign Up UI (email verification enabled).
-- 2. Run the query below in Supabase SQL Editor with your registered email:
--
--    UPDATE public.profiles
--    SET role = 'admin'
--    WHERE lower(email) = 'princekaler7986@gmail.com';
--
-- Never allow self-registration as admin from frontend code.
-- -----------------------------------------------------------------------------
