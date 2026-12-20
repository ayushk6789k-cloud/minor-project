import { useState } from 'react';
import { ShoppingBag, Search, Menu, X, User } from 'lucide-react';
import { useStore } from '@/context/StoreContext';

export function Navbar() {
  const { view, setView, openCatalog, cartCount, setCartOpen, user } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    openCatalog('all', searchInput.trim());
    setSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const navLinkClass = (active: boolean) =>
    `text-sm whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
      active
        ? 'text-[#6B2737] border-[#6B2737] font-medium'
        : 'text-[#5E4D42] border-transparent hover:text-[#2B1E17] hover:border-[#9E7B3B]/60'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E4DACD]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          onClick={() => setView('home')}
          className="font-serif-display text-2xl font-semibold tracking-tight text-[#2B1E17] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Craftora
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          <button onClick={() => openCatalog('all', '')} className={navLinkClass(view === 'shop')}>
            Shop
          </button>
          <button onClick={() => setView('artisans')} className={navLinkClass(view === 'artisans')}>
            Artisans
          </button>
          <button onClick={() => setView('sell')} className={navLinkClass(view === 'sell')}>
            Sell
          </button>
          {user?.role === 'seller' && (
            <button onClick={() => setView('seller')} className={navLinkClass(view === 'seller')}>
              Seller Studio
            </button>
          )}
          {user?.role === 'admin' && (
            <button onClick={() => setView('admin')} className={navLinkClass(view === 'admin')}>
              Admin
            </button>
          )}
        </nav>

        {/* Zone 3: Focused action cluster */}
        <div className="flex items-center gap-4 shrink-0">
          <button
            onClick={() => setSearchOpen((prev) => !prev)}
            className="p-2 text-[#5E4D42] hover:text-[#2B1E17] transition-colors cursor-pointer"
            aria-label="Search handmade creations"
          >
            <Search className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </button>

          <button
            onClick={() => setCartOpen(true)}
            className="relative flex items-center gap-1.5 text-sm text-[#2B1E17] hover:text-[#6B2737] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={`Shopping bag with ${cartCount} items`}
          >
            <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.7} />
            <span className="tabular-nums font-medium">{cartCount}</span>
          </button>

          <button
            onClick={() => setView(user ? 'account' : 'auth')}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium tracking-wide bg-[#6B2737] text-[#FAF7F2] rounded-sm hover:bg-[#541E2B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <User className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>{user ? user.full_name.split(' ')[0] : 'Sign In'}</span>
          </button>

          <button
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 text-[#2B1E17] cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E4DACD] bg-[#F3EDE3]">
          <form onSubmit={handleSearch} className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
            <Search className="h-4 w-4 text-[#78665A] shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search brass jhumkas, leather bags, terracotta bracelets..."
              className="w-full bg-transparent text-sm text-[#2B1E17] placeholder:text-[#78665A] focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium bg-[#2B1E17] text-[#FAF7F2] rounded-sm hover:bg-[#433025] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Search
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="text-xs text-[#78665A] hover:text-[#2B1E17] cursor-pointer"
            >
              Close
            </button>
          </form>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E4DACD] bg-[#FAF7F2] px-4 py-4 space-y-3">
          <button
            onClick={() => { openCatalog('all', ''); setMobileMenuOpen(false); }}
            className="block w-full text-left py-2 text-sm text-[#2B1E17] border-b border-[#E4DACD]/60"
          >
            Shop All Creations
          </button>
          <button
            onClick={() => { setView('artisans'); setMobileMenuOpen(false); }}
            className="block w-full text-left py-2 text-sm text-[#2B1E17] border-b border-[#E4DACD]/60"
          >
            Artisans & Studios
          </button>
          <button
            onClick={() => { setView('sell'); setMobileMenuOpen(false); }}
            className="block w-full text-left py-2 text-sm text-[#2B1E17] border-b border-[#E4DACD]/60"
          >
            Sell on Craftora
          </button>
          {user?.role === 'seller' && (
            <button
              onClick={() => { setView('seller'); setMobileMenuOpen(false); }}
              className="block w-full text-left py-2 text-sm text-[#6B2737] font-medium border-b border-[#E4DACD]/60"
            >
              Seller Studio
            </button>
          )}
          {user?.role === 'admin' && (
            <button
              onClick={() => { setView('admin'); setMobileMenuOpen(false); }}
              className="block w-full text-left py-2 text-sm text-[#6B2737] font-medium border-b border-[#E4DACD]/60"
            >
              Admin Console
            </button>
          )}
          <button
            onClick={() => { setView(user ? 'account' : 'auth'); setMobileMenuOpen(false); }}
            className="w-full py-2.5 text-sm font-medium bg-[#6B2737] text-[#FAF7F2] rounded-sm"
          >
            {user ? `Account (${user.full_name})` : 'Sign In / Create Account'}
          </button>
        </div>
      )}
    </header>
  );
}
