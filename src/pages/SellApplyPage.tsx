import { useState, useEffect } from 'react';
import { Upload } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { supabase, isSupabaseConfigured, apiFetch, uploadImageToStorage } from '@/lib/supabase';
import { sellerApplicationSchema } from '@/lib/validation';
import type { SellerApplication } from '@/types/database';

export function SellApplyPage() {
  const { user, setView, notify } = useStore();
  const [existingApp, setExistingApp] = useState<SellerApplication | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    applicant_name: user?.full_name || '',
    store_name: '',
    email: user?.email || '',
    phone: user?.phone || '',
    craft_specialty: '',
    store_description: '',
    city: '',
    state: '',
    address: '',
    portfolio_note: '',
  });

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !user) return;
    supabase
      .from('seller_applications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setExistingApp(data as SellerApplication);
      });
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = sellerApplicationSchema.safeParse(form);
    if (!parsed.success) {
      notify(parsed.error.issues[0].message, 'error');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      notify('Connect Supabase keys in .env to submit live seller applications.', 'info');
      return;
    }
    if (!user) {
      notify('Please sign in first to submit a seller application.', 'info');
      setView('auth');
      return;
    }

    setSubmitting(true);
    try {
      let logoUrl = '';
      if (logoFile) {
        logoUrl = await uploadImageToStorage('seller-avatars', user.id, logoFile);
      }
      const res = await apiFetch<{ application: SellerApplication }>('/api/seller/apply', {
        method: 'POST',
        body: JSON.stringify({ ...parsed.data, logo_url: logoUrl }),
      });
      setExistingApp(res.application);
      notify('Seller application submitted for admin review.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit application.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (user?.role === 'seller' || user?.role === 'admin') {
    return (
      <main className="max-w-2xl mx-auto px-4 py-20 text-center space-y-5">
        <p className="text-xs text-[#9E7B3B] font-medium">Approved Artisan</p>
        <h1 className="font-serif-display text-4xl text-[#2B1E17]">Your studio is ready</h1>
        <p className="text-sm text-[#5E4D42]">Manage handcrafted listings, inventory, and COD order fulfillment in Seller Studio.</p>
        <button
          onClick={() => setView('seller')}
          className="px-6 py-3 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm cursor-pointer"
        >
          Open Seller Studio
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-14 min-h-[75vh]">
      <div className="mb-10 space-y-3">
        <p className="text-xs text-[#9E7B3B] font-medium">Join Our Collective</p>
        <h1 className="font-serif-display text-4xl sm:text-5xl font-medium text-[#2B1E17]">
          Sell Your Handcrafted Work
        </h1>
        <p className="text-sm text-[#5E4D42] leading-relaxed">
          Craftora reviews every artisan and student studio application manually to keep the marketplace genuinely handmade. Approved sellers receive their own storefront, inventory tracker, and fulfillment dashboard.
        </p>
      </div>

      {existingApp && (
        <div className="mb-8 p-6 bg-[#F3EDE3] border border-[#D5C8B8] rounded-sm space-y-2">
          <p className="text-xs font-medium text-[#6B2737]">
            Application Status: {existingApp.status}
          </p>
          <p className="font-serif-display text-2xl text-[#2B1E17]">{existingApp.store_name}</p>
          <p className="text-xs text-[#5E4D42]">
            {existingApp.status === 'Pending'
              ? 'Our admin team is reviewing your application. You will receive an in-app notification once a decision is made.'
              : existingApp.admin_notes || 'Please contact Craftora support for details.'}
          </p>
        </div>
      )}

      {(!existingApp || existingApp.status === 'Rejected') && (
        <form onSubmit={handleSubmit} className="p-8 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Full Name</label>
              <input required value={form.applicant_name} onChange={(e) => setForm({ ...form, applicant_name: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Studio / Store Name</label>
              <input required value={form.store_name} onChange={(e) => setForm({ ...form, store_name: e.target.value })} placeholder="Jaipur Brass Works" className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Email</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">10-Digit Phone</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="9876543210" className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Craft Specialty</label>
              <input required value={form.craft_specialty} onChange={(e) => setForm({ ...form, craft_specialty: e.target.value })} placeholder="Brass Jewellery, Terracotta, Leather..." className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">City</label>
              <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Varanasi" className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">State</label>
              <input required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} placeholder="Uttar Pradesh" className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Studio Logo (optional)</label>
              <label className="flex items-center gap-2 px-3 py-2.5 text-xs bg-[#F3EDE3] border border-[#D5C8B8] rounded-sm cursor-pointer hover:bg-[#E4DACD]">
                <Upload className="h-3.5 w-3.5" />
                <span className="truncate">{logoFile ? logoFile.name : 'Choose JPG/PNG/WebP'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2B1E17] mb-1">Workshop / Dispatch Address</label>
            <input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2B1E17] mb-1">About Your Craft</label>
            <textarea required rows={4} value={form.store_description} onChange={(e) => setForm({ ...form, store_description: e.target.value })} placeholder="Describe your techniques, materials, and how your pieces are handmade..." className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm" />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm hover:bg-[#541E2B] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Submitting Application...' : 'Submit Seller Application'}
          </button>
        </form>
      )}
    </main>
  );
}
