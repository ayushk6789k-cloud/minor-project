import { useState } from 'react';
import { useStore } from '@/context/StoreContext';

export function Footer() {
  const { openCatalog, setView, notify, supabaseReady } = useStore();
  const [email, setEmail] = useState('');

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@') || !email.includes('.')) {
      notify('Please enter a valid email address.', 'error');
      return;
    }
    notify('Thank you for joining the Craftora studio letter.', 'success');
    setEmail('');
  };

  return (
    <footer className="bg-[#2B1E17] text-[#F3EDE3] border-t border-[#433025]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-[#F3EDE3]/15">
          <div className="md:col-span-5 space-y-4">
            <h2 className="font-serif-display text-3xl font-medium tracking-tight text-[#FAF7F2]">
              Craftora
            </h2>
            <p className="text-sm text-[#D5C8B8] leading-relaxed max-w-sm">
              Every Creation Has a Story. Direct-from-artisan digital marketplace connecting independent Indian makers, student studios, and thoughtful buyers.
            </p>
            <p className="text-xs text-[#C6B39F]">
              Cash on Delivery across India · Free shipping on orders ₹1,499 and above
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-sm font-medium text-[#FAF7F2]">Explore</h3>
            <ul className="space-y-2 text-sm text-[#D5C8B8]">
              <li><button onClick={() => openCatalog('earrings')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">Earrings</button></li>
              <li><button onClick={() => openCatalog('necklaces')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">Necklaces</button></li>
              <li><button onClick={() => openCatalog('bracelets')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">Bracelets</button></li>
              <li><button onClick={() => openCatalog('bags')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">Handmade Bags</button></li>
              <li><button onClick={() => openCatalog('hair-accessories')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">Hair Accessories</button></li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-sm font-medium text-[#FAF7F2]">Marketplace</h3>
            <ul className="space-y-2 text-sm text-[#D5C8B8]">
              <li><button onClick={() => setView('artisans')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">Artisans</button></li>
              <li><button onClick={() => setView('sell')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">Apply as Seller</button></li>
              <li><button onClick={() => setView('account')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">My Orders</button></li>
              <li><button onClick={() => setView('seller')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">Seller Studio</button></li>
              <li><button onClick={() => setView('admin')} className="hover:text-[#FAF7F2] transition-colors cursor-pointer">Admin Console</button></li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-medium text-[#FAF7F2]">Studio Letters</h3>
            <p className="text-xs text-[#D5C8B8] leading-relaxed">
              Occasional notes when makers release new small-batch collections.
            </p>
            <form onSubmit={handleSubscribe} className="flex flex-col gap-2 pt-1">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 text-sm bg-[#3A2920] border border-[#F3EDE3]/20 text-[#FAF7F2] placeholder:text-[#C6B39F] rounded-sm focus:border-[#9E7B3B] focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#FAF7F2] text-[#2B1E17] rounded-sm hover:bg-[#E4DACD] transition-colors cursor-pointer"
              >
                Subscribe
              </button>
            </form>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#C6B39F]">
          <p>© {new Date().getFullYear()} Craftora Marketplace · India (INR ₹) · Cash on Delivery Only</p>
          <p>
            {supabaseReady
              ? 'Connected to Supabase PostgreSQL & Auth'
              : 'Preview mode — add Supabase keys in .env for live database'}
          </p>
        </div>
      </div>
    </footer>
  );
}
