import { useState, useEffect } from 'react';
import { Bell, LogOut, Trash2, ShoppingBag } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { supabase, isSupabaseConfigured, apiFetch, uploadImageToStorage } from '@/lib/supabase';
import { formatINR, formatDate } from '@/lib/format';
import { ProductCard } from '@/components/product/ProductCard';
import { addressSchema } from '@/lib/validation';
import type { Order, Address } from '@/types/database';

type AccountTab = 'orders' | 'wishlist' | 'addresses' | 'profile' | 'notifications';

export function CustomerAccountPage() {
  const {
    user,
    supabaseReady,
    signOut,
    setView,
    products,
    wishlistIds,
    addToCart,
    toggleWishlist,
    notifications,
    unreadCount,
    markNotificationRead,
    refreshProfile,
    notify,
  } = useStore();

  const [tab, setTab] = useState<AccountTab>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    recipient_name: '',
    phone: '',
    address_line1: '',
    city: '',
    state: '',
    pincode: '',
  });

  useEffect(() => {
    if (!user || !isSupabaseConfigured || !supabase) return;
    setFullName(user.full_name);
    setPhone(user.phone || '');

    supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('customer_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setOrders((data || []) as Order[]));

    supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setAddresses((data || []) as Address[]));
  }, [user]);

  if (!user) {
    return (
      <main className="max-w-xl mx-auto px-4 py-20 text-center space-y-5 min-h-[70vh]">
        <h1 className="font-serif-display text-4xl text-[#2B1E17]">Your Craftora Account</h1>
        <p className="text-sm text-[#5E4D42]">
          {supabaseReady
            ? 'Sign in to view your COD order history, saved addresses, wishlist, and notifications.'
            : 'Supabase is not configured yet. Connect your Supabase credentials in .env to enable live accounts, persistent orders, and role-based dashboards.'}
        </p>
        <div className="flex justify-center gap-4 pt-2">
          <button
            onClick={() => setView('auth')}
            className="px-6 py-3 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm cursor-pointer"
          >
            Sign In / Register
          </button>
          <button
            onClick={() => setView('seller')}
            className="px-6 py-3 border border-[#D5C8B8] text-[#2B1E17] text-sm font-medium rounded-sm hover:bg-[#F3EDE3] cursor-pointer"
          >
            Preview Seller Studio
          </button>
        </div>
      </main>
    );
  }

  const wishedProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName.trim(), phone: phone.trim() || null })
        .eq('id', user.id);
      if (error) {
        notify(error.message, 'error');
        return;
      }
      await refreshProfile();
      notify('Profile updated.', 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (file: File) => {
    if (!supabase) return;
    try {
      const url = await uploadImageToStorage('customer-avatars', user.id, file);
      await supabase.from('profiles').update({ avatar_url: url }).eq('id', user.id);
      await refreshProfile();
      notify('Profile photo updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (newPassword.length < 8) {
      notify('Password must be at least 8 characters.', 'error');
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      notify(error.message, 'error');
      return;
    }
    setNewPassword('');
    notify('Password updated successfully.', 'success');
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = addressSchema.safeParse(addrForm);
    if (!parsed.success) {
      notify(parsed.error.issues[0].message, 'error');
      return;
    }
    if (!supabase) return;
    const { data, error } = await supabase
      .from('addresses')
      .insert({ user_id: user.id, ...parsed.data })
      .select()
      .single();
    if (error) {
      notify(error.message, 'error');
      return;
    }
    setAddresses((prev) => [data as Address, ...prev]);
    setAddrForm({ label: 'Home', recipient_name: '', phone: '', address_line1: '', city: '', state: '', pincode: '' });
    notify('Address saved.', 'success');
  };

  const handleDeleteAddress = async (id: string) => {
    if (!supabase) return;
    await supabase.from('addresses').delete().eq('id', id).eq('user_id', user.id);
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    notify('Address removed.', 'info');
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await apiFetch(`/api/orders/${orderId}/cancel`, { method: 'PATCH', body: JSON.stringify({ reason: 'Cancelled by customer' }) });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, order_status: 'Cancelled' } : o)));
      notify('Order cancelled and stock restored.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to cancel order.', 'error');
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[75vh]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4DACD] pb-6 mb-8">
        <div>
          <p className="text-xs text-[#9E7B3B] font-medium capitalize">{user.role} Account · {user.email}</p>
          <h1 className="font-serif-display text-4xl text-[#2B1E17] mt-1">{user.full_name}</h1>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'seller' && (
            <button onClick={() => setView('seller')} className="px-4 py-2 text-xs font-medium bg-[#2B1E17] text-[#FAF7F2] rounded-sm cursor-pointer">
              Seller Studio
            </button>
          )}
          {user.role === 'admin' && (
            <button onClick={() => setView('admin')} className="px-4 py-2 text-xs font-medium bg-[#6B2737] text-[#FAF7F2] rounded-sm cursor-pointer">
              Admin Console
            </button>
          )}
          <button onClick={signOut} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs border border-[#D5C8B8] text-[#5E4D42] rounded-sm hover:bg-[#F3EDE3] cursor-pointer">
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 border-b border-[#E4DACD]/70">
        {([
          ['orders', `Orders (${orders.length})`],
          ['wishlist', `Wishlist (${wishedProducts.length})`],
          ['addresses', `Addresses (${addresses.length})`],
          ['notifications', `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`],
          ['profile', 'Profile & Security'],
        ] as Array<[AccountTab, string]>).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 cursor-pointer ${
              tab === key ? 'bg-[#6B2737] text-[#FAF7F2]' : 'bg-[#F3EDE3] text-[#5E4D42] hover:bg-[#E4DACD]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="space-y-6">
          {orders.length === 0 ? (
            <div className="py-16 text-center bg-[#F3EDE3]/60 border border-[#E4DACD] rounded-sm space-y-3">
              <ShoppingBag className="h-8 w-8 text-[#9E7B3B]/60 mx-auto" />
              <p className="font-serif-display text-2xl text-[#2B1E17]">No orders placed yet</p>
              <button onClick={() => setView('shop')} className="px-5 py-2 text-xs font-medium bg-[#6B2737] text-[#FAF7F2] rounded-sm cursor-pointer">
                Start Shopping
              </button>
            </div>
          ) : (
            orders.map((order) => (
              <article key={order.id} className="p-6 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E4DACD]/70 pb-3">
                  <div>
                    <p className="font-mono text-sm font-medium text-[#2B1E17]">{order.order_number}</p>
                    <p className="text-xs text-[#78665A] mt-0.5">{formatDate(order.created_at)} · Cash on Delivery</p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <p className="text-xs text-[#5E4D42]">
                      Order: <strong className="text-[#2B1E17]">{order.order_status}</strong> · COD Payment: <strong className={order.payment_status === 'Paid' ? 'text-[#2F5D46]' : 'text-[#8A5A1A]'}>{order.payment_status}</strong>
                    </p>
                    <p className="text-sm font-medium tabular-nums text-[#2B1E17]">{formatINR(order.total_amount)}</p>
                  </div>
                </div>
                <div className="space-y-2 text-sm">
                  {(order.order_items || []).map((item) => (
                    <div key={item.id} className="flex justify-between gap-4 text-xs">
                      <span className="text-[#2B1E17]">
                        {item.quantity} × {item.product_name_snapshot} <span className="text-[#78665A]">({item.store_name_snapshot} · {item.fulfillment_status})</span>
                      </span>
                      <span className="tabular-nums text-[#2B1E17]">{formatINR(item.line_total)}</span>
                    </div>
                  ))}
                </div>
                {['Pending', 'Confirmed'].includes(order.order_status) && (
                  <div className="pt-2 flex justify-end">
                    <button
                      onClick={() => handleCancelOrder(order.id)}
                      className="text-xs text-[#9A2A2A] hover:underline cursor-pointer"
                    >
                      Cancel Order
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        wishedProducts.length === 0 ? (
          <p className="text-sm text-[#78665A] py-10">No saved creations yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {wishedProducts.map((p) => (
              <div key={p.id} className="space-y-2">
                <ProductCard product={p} />
                <div className="flex gap-2">
                  <button onClick={() => addToCart(p, 1)} className="flex-1 py-2 text-xs bg-[#2B1E17] text-[#FAF7F2] rounded-sm cursor-pointer">
                    Move to Bag
                  </button>
                  <button onClick={() => toggleWishlist(p.id)} className="px-3 py-2 text-xs border border-[#D5C8B8] text-[#5E4D42] rounded-sm cursor-pointer">
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-4">
            {addresses.map((addr) => (
              <div key={addr.id} className="p-5 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm flex justify-between gap-4">
                <div className="text-xs space-y-1 text-[#5E4D42]">
                  <p className="font-medium text-[#6B2737]">{addr.label}</p>
                  <p className="text-sm font-medium text-[#2B1E17]">{addr.recipient_name}</p>
                  <p>{addr.address_line1}, {addr.city}, {addr.state} — {addr.pincode}</p>
                  <p className="tabular-nums">{addr.phone}</p>
                </div>
                <button onClick={() => handleDeleteAddress(addr.id)} className="text-[#78665A] hover:text-[#9A2A2A] self-start cursor-pointer">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddAddress} className="lg:col-span-6 p-6 bg-[#F3EDE3] border border-[#E4DACD] rounded-sm space-y-3">
            <h2 className="font-serif-display text-2xl text-[#2B1E17]">Add Delivery Address</h2>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Label (Home)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
              <input required placeholder="Recipient Name" value={addrForm.recipient_name} onChange={(e) => setAddrForm({ ...addrForm, recipient_name: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
              <input required placeholder="10-Digit Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm tabular-nums" />
              <input required maxLength={6} placeholder="PIN Code" value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm tabular-nums" />
            </div>
            <input required placeholder="Street Address" value={addrForm.address_line1} onChange={(e) => setAddrForm({ ...addrForm, address_line1: e.target.value })} className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
              <input required placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
            </div>
            <button type="submit" className="w-full py-2.5 text-xs font-medium bg-[#2B1E17] text-[#FAF7F2] rounded-sm cursor-pointer">Save Address</button>
          </form>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-3 max-w-2xl">
          {notifications.length === 0 ? (
            <p className="text-sm text-[#78665A]">You have no notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !n.is_read && markNotificationRead(n.id)}
                className={`p-4 border rounded-sm cursor-pointer ${
                  n.is_read ? 'bg-[#FAF7F2] border-[#E4DACD]' : 'bg-[#F4E9EC]/50 border-[#6B2737]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Bell className="h-3.5 w-3.5 text-[#6B2737]" />
                    <p className="text-sm font-medium text-[#2B1E17]">{n.title}</p>
                  </div>
                  <span className="text-[11px] text-[#78665A]">{formatDate(n.created_at)}</span>
                </div>
                <p className="text-xs text-[#5E4D42] mt-1">{n.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <form onSubmit={handleSaveProfile} className="p-6 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm space-y-4">
            <h2 className="font-serif-display text-2xl text-[#2B1E17]">Account Details</h2>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Full Name</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D5C8B8] rounded-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Phone Number</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#D5C8B8] rounded-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Profile Image</label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => e.target.files?.[0] && handleAvatarUpload(e.target.files[0])}
                className="text-xs text-[#5E4D42]"
              />
            </div>
            <button type="submit" disabled={saving} className="px-5 py-2.5 text-xs font-medium bg-[#6B2737] text-[#FAF7F2] rounded-sm cursor-pointer">
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>

          <form onSubmit={handleChangePassword} className="p-6 bg-[#F3EDE3] border border-[#E4DACD] rounded-sm space-y-4">
            <h2 className="font-serif-display text-2xl text-[#2B1E17]">Change Password</h2>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">New Password</label>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimum 8 characters" className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
            </div>
            <button type="submit" className="px-5 py-2.5 text-xs font-medium bg-[#2B1E17] text-[#FAF7F2] rounded-sm cursor-pointer">
              Update Password
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
