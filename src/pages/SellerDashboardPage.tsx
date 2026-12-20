import { useState, useEffect, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Plus, Trash2, Upload } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { supabase, isSupabaseConfigured, apiFetch, uploadImageToStorage } from '@/lib/supabase';
import { formatINR, formatDate } from '@/lib/format';
import { productFormSchema } from '@/lib/validation';
import type { Product, OrderItem, SellerStore, OrderStatus } from '@/types/database';

interface SellerOrderItemRow extends OrderItem {
  order?: {
    order_number: string;
    payment_status: string;
    delivery_address_snapshot: { recipient_name: string; city: string; state: string; pincode: string; phone: string };
  };
}

export function SellerDashboardPage() {
  const { user, categories, setView, refreshCatalog, notify } = useStore();
  const [tab, setTab] = useState<'overview' | 'products' | 'orders'>('overview');
  const [store, setStore] = useState<SellerStore | null>(null);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [orderItems, setOrderItems] = useState<SellerOrderItemRow[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category_id: '',
    description: '',
    materials: '',
    origin_city: '',
    price: '',
    stock_quantity: '5',
    status: 'active' as const,
    image_url: '',
  });

  const loadSellerData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || !user) return;
    const { data: storeRow } = await supabase
      .from('seller_stores')
      .select('*')
      .eq('owner_id', user.id)
      .maybeSingle();

    setStore(storeRow as SellerStore | null);

    const { data: prods } = await supabase
      .from('products')
      .select('*, category:categories(id, name, slug), images:product_images(*)')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false });
    setMyProducts((prods || []) as Product[]);

    const { data: items } = await supabase
      .from('order_items')
      .select('*, order:orders(order_number, payment_status, delivery_address_snapshot)')
      .eq('seller_id', user.id)
      .order('created_at', { ascending: false });
    setOrderItems((items || []) as SellerOrderItemRow[]);
  }, [user]);

  useEffect(() => {
    loadSellerData();
  }, [loadSellerData]);

  if (!isSupabaseConfigured) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 space-y-6 min-h-[70vh]">
        <p className="text-xs text-[#9E7B3B] font-medium">Seller Studio Preview</p>
        <h1 className="font-serif-display text-4xl text-[#2B1E17]">Artisan Seller Dashboard</h1>
        <div className="p-6 bg-[#F4EFE4] border border-[#9E7B3B]/40 rounded-sm text-sm text-[#5E4D42] space-y-2">
          <p>Connect your Supabase project in <code className="font-mono">.env</code> and approve a seller account from the Admin Console to manage live products, Storage image uploads, inventory alerts, and COD fulfillment.</p>
          <p className="text-xs text-[#78665A]">Security policy: unapproved accounts cannot list products or access another seller’s orders.</p>
        </div>
        <button onClick={() => setView('sell')} className="px-5 py-2.5 text-xs font-medium bg-[#6B2737] text-[#FAF7F2] rounded-sm cursor-pointer">
          View Seller Application Form
        </button>
      </main>
    );
  }

  if (!user || (user.role !== 'seller' && user.role !== 'admin')) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center space-y-4 min-h-[70vh]">
        <h1 className="font-serif-display text-4xl text-[#2B1E17]">Approved Sellers Only</h1>
        <p className="text-sm text-[#5E4D42]">
          Only approved artisans can list handcrafted accessories and manage seller orders.
        </p>
        <button onClick={() => setView('sell')} className="px-6 py-3 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm cursor-pointer">
          Apply to Become a Seller
        </button>
      </main>
    );
  }

  const totalSales = orderItems
    .filter((i) => i.fulfillment_status !== 'Cancelled')
    .reduce((sum, i) => sum + Number(i.line_total), 0);
  const pendingCount = orderItems.filter((i) => ['Pending', 'Confirmed', 'Processing'].includes(i.fulfillment_status)).length;
  const completedCount = orderItems.filter((i) => i.fulfillment_status === 'Delivered').length;
  const lowStockProducts = myProducts.filter((p) => p.stock_quantity <= p.low_stock_threshold);

  const revenueChart = myProducts.slice(0, 6).map((p) => ({
    name: p.name.length > 16 ? `${p.name.slice(0, 14)}…` : p.name,
    stock: p.stock_quantity,
    revenue: orderItems
      .filter((i) => i.product_id === p.id && i.fulfillment_status !== 'Cancelled')
      .reduce((s, i) => s + Number(i.line_total), 0),
  }));

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !store) {
      notify('Store profile not found. Ask an admin to approve your seller store.', 'error');
      return;
    }
    const parsed = productFormSchema.safeParse(form);
    if (!parsed.success) {
      notify(parsed.error.issues[0].message, 'error');
      return;
    }

    setSaving(true);
    try {
      let finalImg = parsed.data.image_url || '';
      if (imageFile) {
        finalImg = await uploadImageToStorage('product-images', user.id, imageFile);
      }

      const slug = `${parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}`;
      const { data: prod, error } = await supabase
        .from('products')
        .insert({
          store_id: store.id,
          seller_id: user.id,
          category_id: parsed.data.category_id,
          name: parsed.data.name,
          slug,
          description: parsed.data.description,
          materials: parsed.data.materials || null,
          origin_city: parsed.data.origin_city || `${store.city}, ${store.state}`,
          price: parsed.data.price,
          stock_quantity: parsed.data.stock_quantity,
          status: parsed.data.stock_quantity === 0 ? 'out_of_stock' : parsed.data.status,
        })
        .select()
        .single();

      if (error || !prod) {
        notify(error?.message || 'Failed to add product.', 'error');
        return;
      }

      if (finalImg) {
        await supabase.from('product_images').insert({
          product_id: prod.id,
          image_url: finalImg,
          alt_text: parsed.data.name,
          is_primary: true,
          sort_order: 1,
        });
      }

      setShowAddForm(false);
      setImageFile(null);
      setForm({ name: '', category_id: '', description: '', materials: '', origin_city: '', price: '', stock_quantity: '5', status: 'active', image_url: '' });
      await loadSellerData();
      await refreshCatalog();
      notify('Product added to your Craftora store.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Product creation failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStock = async (productId: string, nextStock: number) => {
    if (!supabase || nextStock < 0) return;
    await supabase
      .from('products')
      .update({
        stock_quantity: nextStock,
        status: nextStock === 0 ? 'out_of_stock' : 'active',
      })
      .eq('id', productId)
      .eq('seller_id', user.id);
    await loadSellerData();
    await refreshCatalog();
    notify('Inventory updated.', 'success');
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!supabase) return;
    await supabase.from('products').delete().eq('id', productId).eq('seller_id', user.id);
    await loadSellerData();
    await refreshCatalog();
    notify('Product removed.', 'info');
  };

  const handleUpdateFulfillment = async (itemId: string, status: OrderStatus) => {
    try {
      await apiFetch(`/api/seller/order-items/${itemId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ fulfillment_status: status }),
      });
      await loadSellerData();
      notify(`Fulfillment updated to ${status}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[75vh]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4DACD] pb-6 mb-8">
        <div>
          <p className="text-xs text-[#9E7B3B] font-medium">Seller Studio · {store?.city || 'Verified Artisan'}</p>
          <h1 className="font-serif-display text-4xl text-[#2B1E17] mt-1">{store?.store_name || user.full_name}</h1>
        </div>
        <button
          onClick={() => { setTab('products'); setShowAddForm(true); }}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#6B2737] text-[#FAF7F2] text-xs font-medium rounded-sm cursor-pointer self-start"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Product</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 mb-8">
        {(['overview', 'products', 'orders'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-xs font-medium rounded-sm capitalize cursor-pointer ${
              tab === t ? 'bg-[#2B1E17] text-[#FAF7F2]' : 'bg-[#F3EDE3] text-[#5E4D42]'
            }`}
          >
            {t === 'orders' ? `Fulfillment Orders (${orderItems.length})` : t}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Total Products', myProducts.length],
              ['Pending Fulfillment', pendingCount],
              ['Delivered Items', completedCount],
              ['Total Sales (COD)', formatINR(totalSales)],
            ].map(([label, val]) => (
              <div key={String(label)} className="p-5 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm">
                <p className="text-xs text-[#78665A]">{label}</p>
                <p className="text-2xl font-medium tabular-nums text-[#2B1E17] mt-1">{val}</p>
              </div>
            ))}
          </div>

          {lowStockProducts.length > 0 && (
            <div className="p-4 bg-[#F4EFE4] border border-[#9E7B3B]/40 rounded-sm text-xs text-[#5E4D42]">
              <strong className="text-[#8A5A1A]">Low stock notice:</strong> {lowStockProducts.map((p) => `${p.name} (${p.stock_quantity} left)`).join(' · ')}
            </div>
          )}

          <div className="p-6 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm">
            <h2 className="font-serif-display text-2xl text-[#2B1E17] mb-4">Sales by Listing (₹)</h2>
            <div className="h-64">
              {revenueChart.length === 0 ? (
                <p className="text-sm text-[#78665A] pt-16 text-center">Add products to view sales analytics.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={revenueChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DACD" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5E4D42' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#5E4D42' }} />
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                    <Bar dataKey="revenue" fill="#6B2737" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="space-y-8">
          {showAddForm && (
            <form onSubmit={handleCreateProduct} className="p-6 bg-[#F3EDE3] border border-[#E4DACD] rounded-sm space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="font-serif-display text-2xl text-[#2B1E17]">New Handcrafted Product</h2>
                <button type="button" onClick={() => setShowAddForm(false)} className="text-xs text-[#78665A] cursor-pointer">Close</button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input required placeholder="Product Title" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
                <select required value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm">
                  <option value="">Select Category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <input required type="number" min="50" placeholder="Price (₹)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm tabular-nums" />
                <input required type="number" min="0" placeholder="Stock Quantity" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm tabular-nums" />
                <input placeholder="Materials (e.g., Brass, Pearls)" value={form.materials} onChange={(e) => setForm({ ...form, materials: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
                <label className="flex items-center gap-2 px-3 py-2 text-xs bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span className="truncate">{imageFile ? imageFile.name : 'Upload Product Photo (Storage)'}</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setImageFile(e.target.files?.[0] || null)} />
                </label>
              </div>
              <textarea required rows={3} placeholder="Craft description and care notes..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
              <button type="submit" disabled={saving} className="px-6 py-2.5 bg-[#6B2737] text-[#FAF7F2] text-xs font-medium rounded-sm cursor-pointer">
                {saving ? 'Publishing...' : 'Publish Listing'}
              </button>
            </form>
          )}

          <div className="overflow-x-auto border border-[#E4DACD] rounded-sm bg-[#FAF7F2]">
            <table className="w-full text-sm">
              <thead className="bg-[#F3EDE3] text-xs text-[#5E4D42] border-b border-[#E4DACD]">
                <tr>
                  <th className="text-left py-3 px-4 font-medium">Product</th>
                  <th className="text-left py-3 px-4 font-medium">Category</th>
                  <th className="text-right py-3 px-4 font-medium">Price</th>
                  <th className="text-right py-3 px-4 font-medium">Stock</th>
                  <th className="text-left py-3 px-4 font-medium">Status</th>
                  <th className="text-right py-3 px-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DACD]">
                {myProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F3EDE3]/40">
                    <td className="py-3 px-4 font-medium text-[#2B1E17]">{p.name}</td>
                    <td className="py-3 px-4 text-xs text-[#5E4D42]">{p.category?.name}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{formatINR(p.price)}</td>
                    <td className="py-3 px-4 text-right">
                      <input
                        type="number"
                        min="0"
                        defaultValue={p.stock_quantity}
                        onBlur={(e) => handleUpdateStock(p.id, Number(e.target.value))}
                        className="w-16 px-2 py-1 text-right text-xs border border-[#D5C8B8] rounded-sm tabular-nums"
                      />
                    </td>
                    <td className="py-3 px-4 text-xs capitalize text-[#5E4D42]">{p.status.replace('_', ' ')}</td>
                    <td className="py-3 px-4 text-right">
                      <button onClick={() => handleDeleteProduct(p.id)} className="text-[#78665A] hover:text-[#9A2A2A] cursor-pointer" aria-label={`Delete ${p.name}`}>
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orderItems.length === 0 ? (
            <p className="text-sm text-[#78665A]">No customer orders received yet.</p>
          ) : (
            orderItems.map((item) => (
              <div key={item.id} className="p-5 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-mono text-xs text-[#6B2737]">{item.order?.order_number} · {formatDate(item.created_at)}</p>
                  <p className="text-sm font-medium text-[#2B1E17]">{item.quantity} × {item.product_name_snapshot} — <span className="tabular-nums">{formatINR(item.line_total)}</span></p>
                  {item.order?.delivery_address_snapshot && (
                    <p className="text-xs text-[#5E4D42]">
                      Dispatch to: {item.order.delivery_address_snapshot.recipient_name}, {item.order.delivery_address_snapshot.city}, {item.order.delivery_address_snapshot.state} ({item.order.delivery_address_snapshot.pincode})
                    </p>
                  )}
                  <p className="text-xs text-[#78665A]">COD Payment: {item.order?.payment_status || 'Pending'}</p>
                </div>
                <select
                  value={item.fulfillment_status}
                  onChange={(e) => handleUpdateFulfillment(item.id, e.target.value as OrderStatus)}
                  className="px-3 py-2 text-xs bg-[#F3EDE3] border border-[#D5C8B8] rounded-sm self-start md:self-center"
                >
                  {(['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] as OrderStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            ))
          )}
        </div>
      )}
    </main>
  );
}
