import { useState, useEffect, useCallback } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from 'recharts';
import { Trash2 } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { supabase, isSupabaseConfigured, apiFetch } from '@/lib/supabase';
import { formatINR, formatDate } from '@/lib/format';
import type { Profile, SellerApplication, Order, Product, Review } from '@/types/database';

interface AdminOverview {
  stats: {
    totalUsers: number;
    totalCustomers: number;
    totalSellers: number;
    pendingApplications: number;
    totalProducts: number;
    totalOrders: number;
    pendingOrders: number;
    totalSales: number;
  };
  monthlySales: Array<{ month: string; sales: number; orders: number }>;
  topSellers: Array<{ name: string; revenue: number }>;
}

export function AdminDashboardPage() {
  const { user, notify } = useStore();
  const [tab, setTab] = useState<'analytics' | 'applications' | 'users' | 'orders' | 'products' | 'reviews'>('analytics');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [applications, setApplications] = useState<SellerApplication[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);

  const loadAdminData = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase || user?.role !== 'admin') return;
    try {
      const ov = await apiFetch<AdminOverview>('/api/admin/overview');
      setOverview(ov);
    } catch {
      // ignore initial error if server service key unset
    }

    const [appsRes, usersRes, ordersRes, prodsRes, revsRes] = await Promise.all([
      supabase.from('seller_applications').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('*').order('created_at', { ascending: false }),
      supabase.from('products').select('*, store:seller_stores(store_name), category:categories(name)').order('created_at', { ascending: false }),
      supabase.from('reviews').select('*, customer:profiles(full_name), product:products(name)').order('created_at', { ascending: false }),
    ]);

    setApplications((appsRes.data || []) as SellerApplication[]);
    setUsers((usersRes.data || []) as Profile[]);
    setOrders((ordersRes.data || []) as Order[]);
    setProducts((prodsRes.data || []) as Product[]);
    setReviews((revsRes.data || []) as Review[]);
  }, [user]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!isSupabaseConfigured) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-16 space-y-5 min-h-[70vh]">
        <p className="text-xs text-[#9E7B3B] font-medium">Admin Console</p>
        <h1 className="font-serif-display text-4xl text-[#2B1E17]">Marketplace Administration</h1>
        <div className="p-6 bg-[#F4EFE4] border border-[#9E7B3B]/40 rounded-sm text-sm text-[#5E4D42] space-y-2">
          <p>Connect <code className="font-mono">VITE_SUPABASE_URL</code>, <code className="font-mono">VITE_SUPABASE_ANON_KEY</code>, and server-side <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in <code className="font-mono">.env</code> to unlock verified admin oversight.</p>
          <p className="text-xs text-[#78665A]">Admin roles are assigned exclusively via SQL (<code className="font-mono">UPDATE public.profiles SET role = 'admin' WHERE email = '...';</code>) — never through public sign-up.</p>
        </div>
      </main>
    );
  }

  if (!user || user.role !== 'admin') {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center space-y-3 min-h-[70vh]">
        <h1 className="font-serif-display text-4xl text-[#2B1E17]">Restricted Access</h1>
        <p className="text-sm text-[#5E4D42]">This workspace is protected by server-side administrator verification.</p>
      </main>
    );
  }

  const handleReviewApplication = async (id: string, decision: 'Approved' | 'Rejected') => {
    try {
      await apiFetch(`/api/admin/seller-applications/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      notify(`Application ${decision.toLowerCase()}.`, 'success');
      await loadAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const handleToggleSuspend = async (targetId: string, nextSuspended: boolean) => {
    try {
      await apiFetch(`/api/admin/users/${targetId}/suspend`, {
        method: 'PATCH',
        body: JSON.stringify({ is_suspended: nextSuspended }),
      });
      notify(nextSuspended ? 'Account suspended.' : 'Account reactivated.', 'success');
      await loadAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  const handleCodPaymentStatus = async (orderId: string, status: 'Pending' | 'Paid') => {
    try {
      await apiFetch(`/api/admin/orders/${orderId}/payment-status`, {
        method: 'PATCH',
        body: JSON.stringify({ payment_status: status }),
      });
      notify(`COD payment marked ${status}.`, 'success');
      await loadAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cannot update payment status.', 'error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      notify('Product removed.', 'info');
      await loadAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove product.', 'error');
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await apiFetch(`/api/admin/reviews/${id}`, { method: 'DELETE' });
      notify('Review removed.', 'info');
      await loadAdminData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove review.', 'error');
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[75vh]">
      <div className="border-b border-[#E4DACD] pb-6 mb-8">
        <p className="text-xs text-[#9E7B3B] font-medium">Server-Verified Administration</p>
        <h1 className="font-serif-display text-4xl text-[#2B1E17] mt-1">Craftora Admin Console</h1>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 border-b border-[#E4DACD]/70">
        {([
          ['analytics', 'Analytics'],
          ['applications', `Seller Applications (${applications.filter((a) => a.status === 'Pending').length})`],
          ['orders', `Orders (${orders.length})`],
          ['users', `Users (${users.length})`],
          ['products', `Products (${products.length})`],
          ['reviews', `Reviews (${reviews.length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 cursor-pointer ${
              tab === key ? 'bg-[#6B2737] text-[#FAF7F2]' : 'bg-[#F3EDE3] text-[#5E4D42]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'analytics' && overview && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Total Users', overview.stats.totalUsers],
              ['Approved Sellers', overview.stats.totalSellers],
              ['Pending Applications', overview.stats.pendingApplications],
              ['Delivered Revenue', formatINR(overview.stats.totalSales)],
              ['Active Products', overview.stats.totalProducts],
              ['Total Orders', overview.stats.totalOrders],
              ['Pending Orders', overview.stats.pendingOrders],
              ['Customers', overview.stats.totalCustomers],
            ].map(([label, val]) => (
              <div key={String(label)} className="p-5 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm">
                <p className="text-xs text-[#78665A]">{label}</p>
                <p className="text-2xl font-medium tabular-nums text-[#2B1E17] mt-1">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm">
              <h2 className="font-serif-display text-2xl text-[#2B1E17] mb-4">Monthly Sales (₹)</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.monthlySales}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DACD" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#5E4D42' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#5E4D42' }} />
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                    <Area type="monotone" dataKey="sales" stroke="#6B2737" fill="#F4E9EC" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-6 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm">
              <h2 className="font-serif-display text-2xl text-[#2B1E17] mb-4">Top Artisan Studios</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.topSellers}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DACD" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#5E4D42' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#5E4D42' }} />
                    <Tooltip formatter={(v) => formatINR(Number(v))} />
                    <Bar dataKey="revenue" fill="#9E7B3B" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-4">
          {applications.map((app) => (
            <div key={app.id} className="p-6 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-[#6B2737] font-medium">{app.status} · {app.city}, {app.state}</p>
                <h3 className="font-serif-display text-2xl text-[#2B1E17]">{app.store_name}</h3>
                <p className="text-xs text-[#5E4D42]">{app.applicant_name} · {app.email} · {app.craft_specialty}</p>
                <p className="text-xs text-[#78665A] max-w-2xl">{app.store_description}</p>
              </div>
              {app.status === 'Pending' && (
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => handleReviewApplication(app.id, 'Approved')} className="px-4 py-2 text-xs font-medium bg-[#2F5D46] text-[#FAF7F2] rounded-sm cursor-pointer">
                    Approve
                  </button>
                  <button onClick={() => handleReviewApplication(app.id, 'Rejected')} className="px-4 py-2 text-xs font-medium border border-[#9A2A2A] text-[#9A2A2A] rounded-sm cursor-pointer">
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'orders' && (
        <div className="overflow-x-auto border border-[#E4DACD] rounded-sm bg-[#FAF7F2]">
          <table className="w-full text-sm">
            <thead className="bg-[#F3EDE3] text-xs text-[#5E4D42] border-b border-[#E4DACD]">
              <tr>
                <th className="text-left py-3 px-4 font-medium">Order</th>
                <th className="text-left py-3 px-4 font-medium">Date</th>
                <th className="text-right py-3 px-4 font-medium">Total</th>
                <th className="text-left py-3 px-4 font-medium">Fulfillment</th>
                <th className="text-left py-3 px-4 font-medium">COD Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DACD]">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3 px-4 font-mono text-xs">{o.order_number}</td>
                  <td className="py-3 px-4 text-xs text-[#5E4D42]">{formatDate(o.created_at)}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{formatINR(o.total_amount)}</td>
                  <td className="py-3 px-4 text-xs">{o.order_status}</td>
                  <td className="py-3 px-4">
                    <select
                      value={o.payment_status}
                      onChange={(e) => handleCodPaymentStatus(o.id, e.target.value as 'Pending' | 'Paid')}
                      className="px-2 py-1 text-xs border border-[#D5C8B8] rounded-sm bg-[#FAF7F2]"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto border border-[#E4DACD] rounded-sm bg-[#FAF7F2]">
          <table className="w-full text-sm">
            <thead className="bg-[#F3EDE3] text-xs text-[#5E4D42] border-b border-[#E4DACD]">
              <tr>
                <th className="text-left py-3 px-4 font-medium">Name</th>
                <th className="text-left py-3 px-4 font-medium">Email</th>
                <th className="text-left py-3 px-4 font-medium">Role</th>
                <th className="text-left py-3 px-4 font-medium">Status</th>
                <th className="text-right py-3 px-4 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DACD]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 px-4 font-medium text-[#2B1E17]">{u.full_name}</td>
                  <td className="py-3 px-4 text-xs text-[#5E4D42]">{u.email}</td>
                  <td className="py-3 px-4 text-xs capitalize">{u.role}</td>
                  <td className="py-3 px-4 text-xs">{u.is_suspended ? 'Suspended' : 'Active'}</td>
                  <td className="py-3 px-4 text-right">
                    {u.id !== user.id && (
                      <button
                        onClick={() => handleToggleSuspend(u.id, !u.is_suspended)}
                        className="text-xs text-[#6B2737] hover:underline cursor-pointer"
                      >
                        {u.is_suspended ? 'Reactivate' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'products' && (
        <div className="overflow-x-auto border border-[#E4DACD] rounded-sm bg-[#FAF7F2]">
          <table className="w-full text-sm">
            <thead className="bg-[#F3EDE3] text-xs text-[#5E4D42] border-b border-[#E4DACD]">
              <tr>
                <th className="text-left py-3 px-4 font-medium">Title</th>
                <th className="text-left py-3 px-4 font-medium">Studio</th>
                <th className="text-right py-3 px-4 font-medium">Price</th>
                <th className="text-right py-3 px-4 font-medium">Stock</th>
                <th className="text-right py-3 px-4 font-medium">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4DACD]">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-medium text-[#2B1E17]">{p.name}</td>
                  <td className="py-3 px-4 text-xs text-[#5E4D42]">{p.store?.store_name}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{formatINR(p.price)}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{p.stock_quantity}</td>
                  <td className="py-3 px-4 text-right">
                    <button onClick={() => handleDeleteProduct(p.id)} className="text-[#78665A] hover:text-[#9A2A2A] cursor-pointer">
                      <Trash2 className="h-4 w-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r.id} className="p-4 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm flex justify-between gap-4">
              <div className="space-y-1 text-xs">
                <p className="font-medium text-[#2B1E17]">{r.product?.name} · {r.rating}/5 by {r.customer?.full_name}</p>
                <p className="text-[#5E4D42]">{r.comment}</p>
              </div>
              <button onClick={() => handleDeleteReview(r.id)} className="text-[#78665A] hover:text-[#9A2A2A] cursor-pointer">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
