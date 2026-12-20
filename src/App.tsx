import { X } from 'lucide-react';
import { StoreProvider, useStore } from '@/context/StoreContext';
import { Navbar } from '@/components/common/Navbar';
import { Footer } from '@/components/common/Footer';
import { CartDrawer } from '@/components/common/CartDrawer';
import { HomePage } from '@/pages/HomePage';
import { ShopPage } from '@/pages/ShopPage';
import { ProductDetailPage } from '@/pages/ProductDetailPage';
import { ArtisansPage } from '@/pages/ArtisansPage';
import { AuthPage } from '@/pages/AuthPage';
import { CheckoutPage } from '@/pages/CheckoutPage';
import { SellApplyPage } from '@/pages/SellApplyPage';
import { CustomerAccountPage } from '@/pages/CustomerAccountPage';
import { SellerDashboardPage } from '@/pages/SellerDashboardPage';
import { AdminDashboardPage } from '@/pages/AdminDashboardPage';

function ToastStack() {
  const { toasts, dismissToast } = useStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start justify-between gap-3 px-4 py-3 rounded-sm border text-xs shadow-lg ${
            t.tone === 'error'
              ? 'bg-[#FDF2F2] border-[#9A2A2A]/40 text-[#9A2A2A]'
              : t.tone === 'success'
              ? 'bg-[#F0F7F3] border-[#2F5D46]/40 text-[#2F5D46]'
              : 'bg-[#2B1E17] border-[#433025] text-[#FAF7F2]'
          }`}
        >
          <span className="leading-relaxed">{t.text}</span>
          <button onClick={() => dismissToast(t.id)} className="opacity-70 hover:opacity-100 cursor-pointer" aria-label="Dismiss notification">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function CraftoraShell() {
  const { view } = useStore();

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#2B1E17]">
      <Navbar />
      <div className="flex-1">
        {view === 'home' && <HomePage />}
        {view === 'shop' && <ShopPage />}
        {view === 'product' && <ProductDetailPage />}
        {view === 'artisans' && <ArtisansPage />}
        {view === 'auth' && <AuthPage />}
        {view === 'checkout' && <CheckoutPage />}
        {view === 'sell' && <SellApplyPage />}
        {view === 'account' && <CustomerAccountPage />}
        {view === 'seller' && <SellerDashboardPage />}
        {view === 'admin' && <AdminDashboardPage />}
      </div>
      <Footer />
      <CartDrawer />
      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <CraftoraShell />
    </StoreProvider>
  );
}
