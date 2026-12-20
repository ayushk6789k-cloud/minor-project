import { useState, useEffect } from 'react';
import { Banknote, CheckCircle2, ArrowLeft, Plus } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { supabase, isSupabaseConfigured, apiFetch } from '@/lib/supabase';
import { formatINR, computeShipping, getPrimaryImage } from '@/lib/format';
import { addressSchema } from '@/lib/validation';
import { SafeImage } from '@/components/common/SafeImage';
import type { Address } from '@/types/database';

interface ConfirmedOrder {
  order_number: string;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
}

export function CheckoutPage() {
  const { cart, cartSubtotal, user, setView, openCatalog, clearCart, refreshCatalog, notify } = useStore();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedOrder | null>(null);

  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    recipient_name: user?.full_name || '',
    phone: user?.phone || '',
    address_line1: '',
    address_line2: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user) return;
    supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false })
      .then(({ data }) => {
        const list = (data || []) as Address[];
        setAddresses(list);
        if (list.length > 0) setSelectedAddressId(list[0].id);
        else setShowNewAddress(true);
      });
  }, [user]);

  const shipping = computeShipping(cartSubtotal);
  const total = cartSubtotal + shipping;

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = addressSchema.safeParse(newAddr);
    if (!parsed.success) {
      notify(parsed.error.issues[0].message, 'error');
      return;
    }
    if (!isSupabaseConfigured || !supabase || !user) {
      const localId = `preview-${Date.now()}`;
      const created: Address = {
        id: localId,
        user_id: 'preview',
        ...parsed.data,
        address_line2: parsed.data.address_line2 || null,
        landmark: parsed.data.landmark || null,
        is_default: addresses.length === 0,
      };
      setAddresses((prev) => [created, ...prev]);
      setSelectedAddressId(localId);
      setShowNewAddress(false);
      notify('Address selected for preview checkout.', 'success');
      return;
    }

    const { data, error } = await supabase
      .from('addresses')
      .insert({
        user_id: user.id,
        ...parsed.data,
        address_line2: parsed.data.address_line2 || null,
        landmark: parsed.data.landmark || null,
        is_default: addresses.length === 0,
      })
      .select()
      .single();

    if (error) {
      notify(error.message, 'error');
      return;
    }
    setAddresses((prev) => [data as Address, ...prev]);
    setSelectedAddressId(data.id as string);
    setShowNewAddress(false);
    notify('Delivery address saved.', 'success');
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0) {
      notify('Your shopping bag is empty.', 'error');
      return;
    }
    if (!selectedAddressId) {
      notify('Please select or add a delivery address.', 'error');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      notify('Supabase is not connected yet. Connect your Supabase project in .env to persist real COD orders.', 'info');
      return;
    }
    if (!user) {
      notify('Please sign in to place a Cash on Delivery order.', 'info');
      setView('auth');
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `cod-${user.id.slice(0, 8)}-${Date.now()}`;
      const res = await apiFetch<{ order: ConfirmedOrder }>('/api/orders/cod', {
        method: 'POST',
        body: JSON.stringify({
          address_id: selectedAddressId,
          items: cart.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
          customer_notes: notes.trim() || undefined,
          idempotency_key: idempotencyKey,
        }),
      });
      setConfirmed(res.order);
      await clearCart();
      await refreshCatalog();
      notify(`Order ${res.order.order_number} confirmed (Cash on Delivery).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Order could not be placed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <main className="max-w-2xl mx-auto px-4 py-20 text-center space-y-6">
        <CheckCircle2 className="h-14 w-14 text-[#2F5D46] mx-auto" strokeWidth={1.4} />
        <p className="text-xs text-[#9E7B3B] font-medium">Cash on Delivery Confirmed</p>
        <h1 className="font-serif-display text-4xl sm:text-5xl text-[#2B1E17]">
          Order {confirmed.order_number}
        </h1>
        <p className="text-sm text-[#5E4D42] leading-relaxed max-w-md mx-auto">
          Thank you for supporting independent Indian artisans. Your order is currently <strong className="text-[#2B1E17]">{confirmed.order_status}</strong> and payment status is <strong className="text-[#2B1E17]">{confirmed.payment_status}</strong> (pay <span className="tabular-nums font-medium">{formatINR(confirmed.total_amount)}</span> in cash upon delivery).
        </p>
        <div className="pt-4 flex flex-wrap justify-center gap-4">
          <button
            onClick={() => setView('account')}
            className="px-6 py-3 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm hover:bg-[#541E2B] cursor-pointer"
          >
            Track Order
          </button>
          <button
            onClick={() => openCatalog('all')}
            className="px-6 py-3 border border-[#D5C8B8] text-[#2B1E17] text-sm font-medium rounded-sm hover:bg-[#F3EDE3] cursor-pointer"
          >
            Continue Shopping
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[70vh]">
      <button
        onClick={() => openCatalog('all')}
        className="inline-flex items-center gap-2 text-xs text-[#5E4D42] hover:text-[#2B1E17] mb-6 cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Shopping</span>
      </button>

      <h1 className="font-serif-display text-4xl sm:text-5xl font-medium text-[#2B1E17] mb-10">
        Cash on Delivery Checkout
      </h1>

      {!isSupabaseConfigured && (
        <div className="mb-8 p-4 bg-[#F4EFE4] border border-[#9E7B3B]/40 rounded-sm text-xs text-[#5E4D42]">
          Preview mode: live order creation requires connecting your Supabase keys in <code className="font-mono">.env</code>. Checkout totals and address validation are fully active.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-8">
          {/* 1. Delivery Address */}
          <section className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4DACD] pb-3">
              <h2 className="font-serif-display text-2xl text-[#2B1E17]">1. Delivery Address</h2>
              <button
                onClick={() => setShowNewAddress((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6B2737] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showNewAddress ? 'Cancel' : 'Add Address'}</span>
              </button>
            </div>

            {addresses.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => setSelectedAddressId(addr.id)}
                    className={`p-4 text-left border rounded-sm transition-colors cursor-pointer ${
                      selectedAddressId === addr.id
                        ? 'border-[#6B2737] bg-[#F4E9EC]/50'
                        : 'border-[#E4DACD] bg-[#FAF7F2] hover:border-[#9E7B3B]'
                    }`}
                  >
                    <p className="text-xs font-medium text-[#6B2737]">{addr.label}</p>
                    <p className="text-sm font-medium text-[#2B1E17] mt-1">{addr.recipient_name}</p>
                    <p className="text-xs text-[#5E4D42] mt-1 leading-relaxed">
                      {addr.address_line1}{addr.address_line2 ? `, ${addr.address_line2}` : ''}
                      <br />
                      {addr.city}, {addr.state} — {addr.pincode}
                    </p>
                    <p className="text-xs text-[#78665A] mt-1 tabular-nums">{addr.phone}</p>
                  </button>
                ))}
              </div>
            )}

            {(showNewAddress || addresses.length === 0) && (
              <form onSubmit={handleSaveAddress} className="p-6 bg-[#F3EDE3] border border-[#E4DACD] rounded-sm grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#2B1E17] mb-1">Label</label>
                  <input
                    required
                    value={newAddr.label}
                    onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                    placeholder="Home / Hostel / Studio"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2B1E17] mb-1">Recipient Name</label>
                  <input
                    required
                    value={newAddr.recipient_name}
                    onChange={(e) => setNewAddr({ ...newAddr, recipient_name: e.target.value })}
                    placeholder="Aarav Mehta"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2B1E17] mb-1">10-Digit Mobile</label>
                  <input
                    required
                    value={newAddr.phone}
                    onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2B1E17] mb-1">PIN Code</label>
                  <input
                    required
                    maxLength={6}
                    value={newAddr.pincode}
                    onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })}
                    placeholder="302001"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#2B1E17] mb-1">Street Address</label>
                  <input
                    required
                    value={newAddr.address_line1}
                    onChange={(e) => setNewAddr({ ...newAddr, address_line1: e.target.value })}
                    placeholder="House/Flat No., Street Name, Locality"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2B1E17] mb-1">City</label>
                  <input
                    required
                    value={newAddr.city}
                    onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                    placeholder="Jaipur"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2B1E17] mb-1">State</label>
                  <input
                    required
                    value={newAddr.state}
                    onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                    placeholder="Rajasthan"
                    className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-medium bg-[#2B1E17] text-[#FAF7F2] rounded-sm hover:bg-[#433025] cursor-pointer"
                  >
                    Save Delivery Address
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* 2. Payment Method — Cash on Delivery ONLY */}
          <section className="space-y-4">
            <h2 className="font-serif-display text-2xl text-[#2B1E17] border-b border-[#E4DACD] pb-3">
              2. Payment Method
            </h2>
            <div className="p-5 bg-[#FAF7F2] border border-[#6B2737] rounded-sm flex items-start gap-3.5">
              <Banknote className="h-5 w-5 text-[#6B2737] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#2B1E17]">Cash on Delivery (COD)</p>
                <p className="text-xs text-[#5E4D42] leading-relaxed">
                  Craftora accepts Cash on Delivery exclusively. No online card, UPI, or wallet payment is collected on this site. Payment status remains Pending until cash is received at delivery.
                </p>
              </div>
            </div>
          </section>

          {/* 3. Delivery Notes */}
          <section className="space-y-2">
            <label htmlFor="order-notes" className="block text-xs font-medium text-[#2B1E17]">
              Delivery Note (optional)
            </label>
            <textarea
              id="order-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Preferred delivery hours or landmark instructions..."
              className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm focus:border-[#6B2737] focus:outline-none"
            />
          </section>
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="p-6 bg-[#F3EDE3] border border-[#E4DACD] rounded-sm space-y-5 lg:sticky lg:top-24">
            <h2 className="font-serif-display text-2xl text-[#2B1E17]">Order Summary</h2>

            {cart.length === 0 ? (
              <p className="text-sm text-[#78665A]">Your bag is empty.</p>
            ) : (
              <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={item.product_id} className="flex gap-3 text-sm">
                    <div className="w-14 h-14 bg-[#FAF7F2] rounded-sm overflow-hidden shrink-0">
                      <SafeImage src={getPrimaryImage(item.product.images)} alt={item.product.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-[#2B1E17] truncate">{item.product.name}</p>
                      <p className="text-xs text-[#78665A]">
                        Qty {item.quantity} · {item.product.store?.store_name}
                      </p>
                    </div>
                    <span className="tabular-nums font-medium text-[#2B1E17] shrink-0">
                      {formatINR(item.product.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <dl className="pt-4 border-t border-[#D5C8B8] space-y-2 text-sm">
              <div className="flex justify-between text-[#5E4D42]">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatINR(cartSubtotal)}</dd>
              </div>
              <div className="flex justify-between text-[#5E4D42]">
                <dt>Pan-India Delivery</dt>
                <dd className="tabular-nums">{shipping === 0 ? 'Free' : formatINR(shipping)}</dd>
              </div>
              <div className="flex justify-between text-base font-medium text-[#2B1E17] pt-3 border-t border-[#D5C8B8]">
                <dt>Payable on Delivery</dt>
                <dd className="tabular-nums">{formatINR(total)}</dd>
              </div>
            </dl>

            <button
              onClick={handlePlaceOrder}
              disabled={submitting || cart.length === 0}
              className="w-full py-3.5 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm hover:bg-[#541E2B] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Confirming COD Order...' : `Confirm COD Order · ${formatINR(total)}`}
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
}
