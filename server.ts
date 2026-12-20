import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Security headers suitable for embedded preview frame
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || '';

const isSupabaseServerConfigured = Boolean(
  SUPABASE_URL &&
  SUPABASE_SERVICE_ROLE_KEY &&
  !SUPABASE_URL.includes('your-project-ref') &&
  !SUPABASE_SERVICE_ROLE_KEY.includes('your-supabase-service-role')
);

const isSupabasePublicConfigured = Boolean(
  SUPABASE_URL &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_URL.includes('your-project-ref') &&
  !SUPABASE_ANON_KEY.includes('your-supabase-anon')
);

function getAdminSupabase(): SupabaseClient | null {
  if (!isSupabaseServerConfigured) return null;
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

interface AuthenticatedProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'customer' | 'seller' | 'admin';
  is_suspended: boolean;
}

interface AuthedRequest extends Request {
  userProfile?: AuthenticatedProfile;
  supabaseAdmin?: SupabaseClient;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const admin = getAdminSupabase();
  if (!admin) {
    res.status(503).json({
      error: 'Supabase server credentials are not configured yet. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select('id, email, full_name, role, is_suspended')
    .eq('id', userData.user.id)
    .single();

  if (profErr || !profile) {
    res.status(403).json({ error: 'User profile could not be verified.' });
    return;
  }

  if (profile.is_suspended) {
    res.status(403).json({ error: 'Your account has been suspended. Please contact support.' });
    return;
  }

  req.userProfile = profile as AuthenticatedProfile;
  req.supabaseAdmin = admin;
  next();
}

function requireRole(roles: Array<'customer' | 'seller' | 'admin'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.userProfile || !roles.includes(req.userProfile.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

// =============================================================================
// Public Health & Config Status
// =============================================================================
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'craftora-api' });
});

app.get('/api/config/status', (_req, res) => {
  res.json({
    supabaseClientConfigured: isSupabasePublicConfigured,
    supabaseServerConfigured: isSupabaseServerConfigured,
    paymentMethod: 'COD',
  });
});

// =============================================================================
// Public Catalog Query (Validated & Parameterized)
// =============================================================================
const productsQuerySchema = z.object({
  q: z.string().max(120).optional(),
  category: z.string().max(64).optional(),
  minPrice: z.coerce.number().min(0).max(500000).optional(),
  maxPrice: z.coerce.number().min(0).max(500000).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'rating']).default('newest'),
  featured: z.enum(['true', 'false']).optional(),
});

app.get('/api/products', async (req, res) => {
  const admin = getAdminSupabase();
  if (!admin) {
    res.status(503).json({ error: 'Supabase not configured', code: 'SUPABASE_NOT_CONFIGURED' });
    return;
  }

  const parsed = productsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid search filters.' });
    return;
  }

  const { q, category, minPrice, maxPrice, sort, featured } = parsed.data;

  let query = admin
    .from('products')
    .select(`
      id, store_id, seller_id, category_id, name, slug, description, materials, origin_city,
      price, stock_quantity, low_stock_threshold, status, is_featured, average_rating, review_count,
      created_at, updated_at,
      category:categories!inner(id, name, slug),
      store:seller_stores!inner(id, store_name, slug, city, state, craft_specialty, is_verified, is_suspended),
      images:product_images(id, image_url, alt_text, is_primary, sort_order)
    `)
    .in('status', ['active', 'out_of_stock'])
    .eq('store.is_verified', true)
    .eq('store.is_suspended', false);

  if (category && category !== 'all') {
    query = query.eq('category.slug', category);
  }
  if (typeof minPrice === 'number') {
    query = query.gte('price', minPrice);
  }
  if (typeof maxPrice === 'number' && maxPrice > 0) {
    query = query.lte('price', maxPrice);
  }
  if (featured === 'true') {
    query = query.eq('is_featured', true);
  }
  if (q && q.trim()) {
    const safeTerm = q.trim().replace(/[%_,()]/g, ' ');
    query = query.or(`name.ilike.%${safeTerm}%,description.ilike.%${safeTerm}%`);
  }

  switch (sort) {
    case 'price_asc':
      query = query.order('price', { ascending: true });
      break;
    case 'price_desc':
      query = query.order('price', { ascending: false });
      break;
    case 'rating':
      query = query.order('average_rating', { ascending: false });
      break;
    default:
      query = query.order('created_at', { ascending: false });
  }

  const { data, error } = await query;
  if (error) {
    res.status(500).json({ error: 'Failed to load products.' });
    return;
  }
  res.json({ products: data || [] });
});

// =============================================================================
// Customer COD Checkout (Server-Validated Atomic RPC — NO Online Payment)
// =============================================================================
const codOrderSchema = z.object({
  address_id: z.string().uuid(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        quantity: z.number().int().min(1).max(25),
      })
    )
    .min(1)
    .max(50),
  customer_notes: z.string().max(400).optional(),
  idempotency_key: z.string().min(8).max(120).optional(),
});

app.post('/api/orders/cod', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = codOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please check your order details and try again.', details: parsed.error.flatten() });
    return;
  }

  const admin = req.supabaseAdmin!;
  const user = req.userProfile!;
  const { address_id, items, customer_notes, idempotency_key } = parsed.data;

  const { data, error } = await admin.rpc('place_cod_order', {
    p_customer_id: user.id,
    p_address_id: address_id,
    p_items: items,
    p_customer_notes: customer_notes || null,
    p_idempotency_key: idempotency_key || null,
  });

  if (error) {
    res.status(400).json({ error: error.message || 'Unable to place Cash on Delivery order.' });
    return;
  }

  res.status(201).json({ order: data });
});

// Customer cancels eligible order
app.patch('/api/orders/:orderId/cancel', requireAuth, async (req: AuthedRequest, res: Response) => {
  const orderId = req.params.orderId;
  if (!z.string().uuid().safeParse(orderId).success) {
    res.status(400).json({ error: 'Invalid order identifier.' });
    return;
  }

  const admin = req.supabaseAdmin!;
  const user = req.userProfile!;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 300) : 'Cancelled by customer';

  const { data: order, error: fetchErr } = await admin
    .from('orders')
    .select('id, order_number, customer_id, order_status')
    .eq('id', orderId)
    .single();

  if (fetchErr || !order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (order.customer_id !== user.id && user.role !== 'admin') {
    res.status(403).json({ error: 'You cannot cancel another customer’s order.' });
    return;
  }

  if (!['Pending', 'Confirmed'].includes(order.order_status)) {
    res.status(400).json({ error: `Orders in "${order.order_status}" stage cannot be cancelled.` });
    return;
  }

  const { error: updErr } = await admin
    .from('orders')
    .update({
      order_status: 'Cancelled',
      cancelled_at: new Date().toISOString(),
      cancel_reason: reason,
    })
    .eq('id', orderId);

  if (updErr) {
    res.status(500).json({ error: 'Failed to cancel order.' });
    return;
  }

  // Restore inventory for each order item
  const { data: items } = await admin
    .from('order_items')
    .select('id, product_id, quantity, seller_id')
    .eq('order_id', orderId);

  for (const item of items || []) {
    await admin
      .from('order_items')
      .update({ fulfillment_status: 'Cancelled' })
      .eq('id', item.id);

    if (item.product_id) {
      const { data: prod } = await admin
        .from('products')
        .select('stock_quantity, status')
        .eq('id', item.product_id)
        .single();
      if (prod) {
        const restored = prod.stock_quantity + item.quantity;
        await admin
          .from('products')
          .update({
            stock_quantity: restored,
            status: prod.status === 'out_of_stock' && restored > 0 ? 'active' : prod.status,
          })
          .eq('id', item.product_id);
      }
    }

    await admin.from('notifications').insert({
      user_id: item.seller_id,
      type: 'order_status',
      title: 'Order cancelled',
      message: `Order ${order.order_number} was cancelled. Stock has been restored.`,
      reference_id: order.id,
    });
  }

  res.json({ success: true, order_status: 'Cancelled' });
});

// =============================================================================
// Seller Application & Fulfillment APIs
// =============================================================================
const sellerAppSchema = z.object({
  applicant_name: z.string().min(2).max(100),
  store_name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().min(10).max(20),
  craft_specialty: z.string().min(2).max(100),
  store_description: z.string().min(15).max(1000),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  address: z.string().min(8).max(300),
  portfolio_note: z.string().max(400).optional(),
  logo_url: z.string().url().optional().or(z.literal('')),
});

app.post('/api/seller/apply', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = sellerAppSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required seller application fields.' });
    return;
  }

  const admin = req.supabaseAdmin!;
  const user = req.userProfile!;

  const { data: existing } = await admin
    .from('seller_applications')
    .select('id, status')
    .eq('user_id', user.id)
    .in('status', ['Pending', 'Approved'])
    .maybeSingle();

  if (existing) {
    res.status(409).json({
      error: existing.status === 'Approved'
        ? 'You are already an approved seller.'
        : 'You already have a pending seller application under review.',
    });
    return;
  }

  const payload = parsed.data;
  const { data: appRow, error } = await admin
    .from('seller_applications')
    .insert({
      user_id: user.id,
      applicant_name: payload.applicant_name,
      store_name: payload.store_name,
      email: payload.email,
      phone: payload.phone,
      craft_specialty: payload.craft_specialty,
      store_description: payload.store_description,
      city: payload.city,
      state: payload.state,
      address: payload.address,
      portfolio_note: payload.portfolio_note || null,
      logo_url: payload.logo_url || null,
      status: 'Pending',
    })
    .select()
    .single();

  if (error) {
    res.status(500).json({ error: 'Failed to submit seller application.' });
    return;
  }

  // Notify admins
  const { data: admins } = await admin.from('profiles').select('id').eq('role', 'admin');
  for (const a of admins || []) {
    await admin.from('notifications').insert({
      user_id: a.id,
      type: 'seller_application',
      title: 'New seller application',
      message: `${payload.store_name} (${payload.city}) applied to sell handcrafted goods.`,
      reference_id: appRow.id,
    });
  }

  res.status(201).json({ application: appRow });
});

const fulfillmentSchema = z.object({
  fulfillment_status: z.enum(['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']),
  seller_notes: z.string().max(300).optional(),
});

app.patch('/api/seller/order-items/:itemId/status', requireAuth, requireRole(['seller', 'admin']), async (req: AuthedRequest, res: Response) => {
  const itemId = req.params.itemId;
  if (!z.string().uuid().safeParse(itemId).success) {
    res.status(400).json({ error: 'Invalid order item ID.' });
    return;
  }

  const parsed = fulfillmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid fulfillment status.' });
    return;
  }

  const admin = req.supabaseAdmin!;
  const user = req.userProfile!;

  const { data: item, error: itemErr } = await admin
    .from('order_items')
    .select('id, order_id, seller_id, product_name_snapshot')
    .eq('id', itemId)
    .single();

  if (itemErr || !item) {
    res.status(404).json({ error: 'Order item not found.' });
    return;
  }

  if (item.seller_id !== user.id && user.role !== 'admin') {
    res.status(403).json({ error: 'You cannot update another seller’s order item.' });
    return;
  }

  const { error: updErr } = await admin
    .from('order_items')
    .update({
      fulfillment_status: parsed.data.fulfillment_status,
      seller_notes: parsed.data.seller_notes ?? null,
    })
    .eq('id', itemId);

  if (updErr) {
    res.status(500).json({ error: 'Failed to update fulfillment status.' });
    return;
  }

  // Recompute parent order status based on all items
  const { data: siblings } = await admin
    .from('order_items')
    .select('fulfillment_status')
    .eq('order_id', item.order_id);

  const statuses = (siblings || []).map((s) => s.fulfillment_status);
  let nextOrderStatus: string = 'Pending';
  if (statuses.every((s) => s === 'Cancelled')) nextOrderStatus = 'Cancelled';
  else if (statuses.every((s) => s === 'Delivered' || s === 'Cancelled')) nextOrderStatus = 'Delivered';
  else if (statuses.some((s) => s === 'Shipped')) nextOrderStatus = 'Shipped';
  else if (statuses.some((s) => s === 'Processing')) nextOrderStatus = 'Processing';
  else if (statuses.some((s) => s === 'Confirmed')) nextOrderStatus = 'Confirmed';

  const { data: parentOrder } = await admin
    .from('orders')
    .update({ order_status: nextOrderStatus })
    .eq('id', item.order_id)
    .select('customer_id, order_number')
    .single();

  if (parentOrder) {
    await admin.from('notifications').insert({
      user_id: parentOrder.customer_id,
      type: 'order_status',
      title: `Order ${parentOrder.order_number} updated`,
      message: `${item.product_name_snapshot} is now ${parsed.data.fulfillment_status}.`,
      reference_id: item.order_id,
    });
  }

  res.json({ success: true, order_status: nextOrderStatus });
});

// =============================================================================
// Admin-Only Protected APIs
// =============================================================================
app.get('/api/admin/overview', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const admin = req.supabaseAdmin!;

  const [profilesRes, appsRes, productsRes, ordersRes, itemsRes] = await Promise.all([
    admin.from('profiles').select('id, role, created_at, is_suspended'),
    admin.from('seller_applications').select('id, status'),
    admin.from('products').select('id, status'),
    admin.from('orders').select('id, order_number, total_amount, order_status, payment_status, created_at'),
    admin.from('order_items').select('product_name_snapshot, store_name_snapshot, quantity, line_total, fulfillment_status'),
  ]);

  const profiles = profilesRes.data || [];
  const apps = appsRes.data || [];
  const products = productsRes.data || [];
  const orders = ordersRes.data || [];
  const items = itemsRes.data || [];

  const deliveredRevenue = orders
    .filter((o) => o.order_status === 'Delivered' || o.payment_status === 'Paid')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  // Aggregate monthly sales from actual DB records
  const monthlyMap = new Map<string, { month: string; sales: number; orders: number }>();
  for (const o of orders) {
    if (o.order_status === 'Cancelled') continue;
    const d = new Date(o.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    const entry = monthlyMap.get(key) || { month: label, sales: 0, orders: 0 };
    entry.sales += Number(o.total_amount || 0);
    entry.orders += 1;
    monthlyMap.set(key, entry);
  }

  // Top sellers
  const sellerMap = new Map<string, number>();
  for (const item of items) {
    if (item.fulfillment_status === 'Cancelled') continue;
    sellerMap.set(
      item.store_name_snapshot,
      (sellerMap.get(item.store_name_snapshot) || 0) + Number(item.line_total || 0)
    );
  }

  res.json({
    stats: {
      totalUsers: profiles.length,
      totalCustomers: profiles.filter((p) => p.role === 'customer').length,
      totalSellers: profiles.filter((p) => p.role === 'seller').length,
      pendingApplications: apps.filter((a) => a.status === 'Pending').length,
      totalProducts: products.length,
      totalOrders: orders.length,
      pendingOrders: orders.filter((o) => o.order_status === 'Pending').length,
      totalSales: deliveredRevenue,
    },
    monthlySales: Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val),
    topSellers: Array.from(sellerMap.entries())
      .map(([name, revenue]) => ({ name, revenue }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6),
  });
});

const reviewAppSchema = z.object({
  decision: z.enum(['Approved', 'Rejected']),
  admin_notes: z.string().max(400).optional(),
});

app.patch('/api/admin/seller-applications/:id/review', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const appId = req.params.id;
  if (!z.string().uuid().safeParse(appId).success) {
    res.status(400).json({ error: 'Invalid application ID.' });
    return;
  }

  const parsed = reviewAppSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review decision.' });
    return;
  }

  const admin = req.supabaseAdmin!;
  const reviewer = req.userProfile!;

  const { data: application, error: appErr } = await admin
    .from('seller_applications')
    .select('*')
    .eq('id', appId)
    .single();

  if (appErr || !application) {
    res.status(404).json({ error: 'Seller application not found.' });
    return;
  }

  const { decision, admin_notes } = parsed.data;

  const { error: updErr } = await admin
    .from('seller_applications')
    .update({
      status: decision,
      admin_notes: admin_notes || null,
      reviewed_by: reviewer.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', appId);

  if (updErr) {
    res.status(500).json({ error: 'Failed to update application status.' });
    return;
  }

  if (decision === 'Approved') {
    const slugBase = application.store_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const slug = `${slugBase}-${application.id.slice(0, 4)}`;

    await admin.from('seller_stores').upsert(
      {
        owner_id: application.user_id,
        store_name: application.store_name,
        slug,
        craft_specialty: application.craft_specialty,
        description: application.store_description,
        logo_url: application.logo_url || null,
        city: application.city,
        state: application.state,
        phone: application.phone,
        is_verified: true,
        is_suspended: false,
      },
      { onConflict: 'owner_id' }
    );

    // Promote user role server-side (never trust client role!)
    await admin.from('profiles').update({ role: 'seller' }).eq('id', application.user_id);
  }

  await admin.from('notifications').insert({
    user_id: application.user_id,
    type: 'seller_decision',
    title: decision === 'Approved' ? 'Seller application approved' : 'Seller application update',
    message:
      decision === 'Approved'
        ? `Congratulations! "${application.store_name}" is now live on Craftora.`
        : `Your application for "${application.store_name}" was not approved. ${admin_notes || ''}`.trim(),
    reference_id: application.id,
  });

  res.json({ success: true, status: decision });
});

app.patch('/api/admin/orders/:id/payment-status', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const orderId = req.params.id;
  const parsed = z.object({ payment_status: z.enum(['Pending', 'Paid']) }).safeParse(req.body);
  if (!z.string().uuid().safeParse(orderId).success || !parsed.success) {
    res.status(400).json({ error: 'Invalid order or payment status.' });
    return;
  }

  const admin = req.supabaseAdmin!;
  const reviewer = req.userProfile!;

  const { data: order } = await admin
    .from('orders')
    .select('id, order_number, customer_id, order_status')
    .eq('id', orderId)
    .single();

  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (parsed.data.payment_status === 'Paid' && order.order_status !== 'Delivered') {
    res.status(400).json({ error: 'COD payment can only be marked Paid after delivery.' });
    return;
  }

  const { error } = await admin
    .from('orders')
    .update({
      payment_status: parsed.data.payment_status,
      paid_at: parsed.data.payment_status === 'Paid' ? new Date().toISOString() : null,
      paid_updated_by: reviewer.id,
    })
    .eq('id', orderId);

  if (error) {
    res.status(500).json({ error: 'Failed to update COD payment status.' });
    return;
  }

  await admin.from('notifications').insert({
    user_id: order.customer_id,
    type: 'order_status',
    title: `COD payment marked ${parsed.data.payment_status}`,
    message: `Payment status for order ${order.order_number} is now ${parsed.data.payment_status}.`,
    reference_id: order.id,
  });

  res.json({ success: true, payment_status: parsed.data.payment_status });
});

app.patch('/api/admin/users/:id/suspend', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const targetId = req.params.id;
  const parsed = z.object({ is_suspended: z.boolean() }).safeParse(req.body);
  if (!z.string().uuid().safeParse(targetId).success || !parsed.success) {
    res.status(400).json({ error: 'Invalid request.' });
    return;
  }
  if (targetId === req.userProfile!.id) {
    res.status(400).json({ error: 'You cannot suspend your own admin account.' });
    return;
  }

  const admin = req.supabaseAdmin!;
  const { error } = await admin
    .from('profiles')
    .update({ is_suspended: parsed.data.is_suspended })
    .eq('id', targetId);

  if (error) {
    res.status(500).json({ error: 'Failed to update user status.' });
    return;
  }

  await admin
    .from('seller_stores')
    .update({ is_suspended: parsed.data.is_suspended })
    .eq('owner_id', targetId);

  res.json({ success: true, is_suspended: parsed.data.is_suspended });
});

app.delete('/api/admin/reviews/:id', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const reviewId = req.params.id;
  if (!z.string().uuid().safeParse(reviewId).success) {
    res.status(400).json({ error: 'Invalid review ID.' });
    return;
  }
  const { error } = await req.supabaseAdmin!.from('reviews').delete().eq('id', reviewId);
  if (error) {
    res.status(500).json({ error: 'Failed to remove review.' });
    return;
  }
  res.json({ success: true });
});

app.delete('/api/admin/products/:id', requireAuth, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const productId = req.params.id;
  if (!z.string().uuid().safeParse(productId).success) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const { error } = await req.supabaseAdmin!.from('products').delete().eq('id', productId);
  if (error) {
    res.status(500).json({ error: 'Failed to delete product.' });
    return;
  }
  res.json({ success: true });
});

// =============================================================================
// Vite Dev Middleware / Production Static Assets
// =============================================================================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT || 3000);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Craftora server listening on http://localhost:${port}`);
    if (!isSupabasePublicConfigured) {
      console.log('Note: Supabase credentials not yet set in .env — running in catalog preview mode.');
    }
  });
}

startServer();
