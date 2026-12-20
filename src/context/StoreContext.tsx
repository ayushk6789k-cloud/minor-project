import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured, apiFetch } from '@/lib/supabase';
import { PREVIEW_CATEGORIES, PREVIEW_PRODUCTS, PREVIEW_STORES } from '@/data/previewCatalog';
import type {
  Profile,
  Category,
  Product,
  SellerStore,
  CartItem,
  AppNotification,
  AppView,
} from '@/types/database';

interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

interface StoreContextValue {
  view: AppView;
  setView: (v: AppView) => void;
  selectedProductId: string | null;
  openProduct: (id: string) => void;
  catalogCategory: string;
  catalogQuery: string;
  openCatalog: (category?: string, query?: string) => void;

  supabaseReady: boolean;
  user: Profile | null;
  authLoading: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;

  categories: Category[];
  products: Product[];
  stores: SellerStore[];
  catalogLoading: boolean;
  refreshCatalog: () => Promise<void>;

  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: Product, quantity?: number) => Promise<void>;
  updateCartQty: (productId: string, quantity: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  cartCount: number;
  cartSubtotal: number;

  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;

  notifications: AppNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  refreshNotifications: () => Promise<void>;

  toasts: ToastMessage[];
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: (id: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [view, setViewState] = useState<AppView>('home');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [catalogCategory, setCatalogCategory] = useState<string>('all');
  const [catalogQuery, setCatalogQuery] = useState<string>('');

  const [user, setUser] = useState<Profile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);

  const [categories, setCategories] = useState<Category[]>(isSupabaseConfigured ? [] : PREVIEW_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(isSupabaseConfigured ? [] : PREVIEW_PRODUCTS);
  const [stores, setStores] = useState<SellerStore[]>(isSupabaseConfigured ? [] : PREVIEW_STORES);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(isSupabaseConfigured);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setView = useCallback((next: AppView) => {
    setViewState(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openProduct = useCallback((id: string) => {
    setSelectedProductId(id);
    setViewState('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openCatalog = useCallback((category = 'all', query = '') => {
    setCatalogCategory(category);
    setCatalogQuery(query);
    setViewState('shop');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshCatalog = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setCategories(PREVIEW_CATEGORIES);
      setProducts(PREVIEW_PRODUCTS);
      setStores(PREVIEW_STORES);
      setCatalogLoading(false);
      return;
    }

    setCatalogLoading(true);
    try {
      const [catsRes, storesRes, prodsRes] = await Promise.all([
        supabase.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
        supabase.from('seller_stores').select('*').eq('is_verified', true).eq('is_suspended', false),
        supabase
          .from('products')
          .select(`
            *,
            category:categories(id, name, slug),
            store:seller_stores(id, store_name, slug, city, state, craft_specialty, is_verified, is_suspended),
            images:product_images(id, product_id, image_url, alt_text, is_primary, sort_order)
          `)
          .in('status', ['active', 'out_of_stock'])
          .order('created_at', { ascending: false }),
      ]);

      if (catsRes.data) setCategories(catsRes.data as Category[]);
      if (storesRes.data) setStores(storesRes.data as SellerStore[]);
      if (prodsRes.data) {
        setProducts(
          (prodsRes.data as Product[]).filter(
            (p) => p.store?.is_verified !== false && p.store?.is_suspended !== true
          )
        );
      }
    } catch {
      notify('Could not refresh catalog from Supabase.', 'error');
    } finally {
      setCatalogLoading(false);
    }
  }, [notify]);

  const loadUserScopedData = useCallback(async (profileId: string) => {
    if (!supabase) return;

    // Cart
    const { data: cartRow } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', profileId)
      .maybeSingle();

    if (cartRow?.id) {
      const { data: items } = await supabase
        .from('cart_items')
        .select(`
          id, product_id, quantity,
          product:products(
            *,
            category:categories(id, name, slug),
            store:seller_stores(id, store_name, slug, city, state, craft_specialty, is_verified, is_suspended),
            images:product_images(id, product_id, image_url, alt_text, is_primary, sort_order)
          )
        `)
        .eq('cart_id', cartRow.id);

      if (items) {
        setCart(
          items
            .filter((i: Record<string, unknown>) => i.product)
            .map((i: Record<string, unknown>) => ({
              id: String(i.id),
              product_id: String(i.product_id),
              quantity: Number(i.quantity),
              product: i.product as Product,
            }))
        );
      }
    }

    // Wishlist
    const { data: wish } = await supabase
      .from('wishlists')
      .select('product_id')
      .eq('user_id', profileId);
    setWishlistIds((wish || []).map((w) => w.product_id as string));

    // Notifications
    const { data: notifs } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', profileId)
      .order('created_at', { ascending: false })
      .limit(30);
    setNotifications((notifs || []) as AppNotification[]);
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!supabase || !user) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30);
    setNotifications((data || []) as AppNotification[]);
  }, [user]);

  const refreshProfile = useCallback(async () => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }
    const { data: sessionData } = await supabase.auth.getSession();
    const authUser = sessionData.session?.user;
    if (!authUser) {
      setUser(null);
      setCart([]);
      setWishlistIds([]);
      setNotifications([]);
      setAuthLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (profile) {
      setUser(profile as Profile);
      await loadUserScopedData(profile.id as string);
    }
    setAuthLoading(false);
  }, [loadUserScopedData]);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return;
    }
    refreshProfile();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        refreshProfile();
      } else {
        setUser(null);
        setCart([]);
        setWishlistIds([]);
        setNotifications([]);
      }
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, [refreshProfile]);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setCart([]);
    setWishlistIds([]);
    setNotifications([]);
    notify('Signed out of Craftora.', 'info');
    setView('home');
  }, [notify, setView]);

  const ensureCartId = async (userId: string): Promise<string | null> => {
    if (!supabase) return null;
    const { data: existing } = await supabase.from('carts').select('id').eq('user_id', userId).maybeSingle();
    if (existing?.id) return existing.id as string;
    const { data: created } = await supabase.from('carts').insert({ user_id: userId }).select('id').single();
    return (created?.id as string) || null;
  };

  const addToCart = useCallback(
    async (product: Product, quantity = 1) => {
      if (product.stock_quantity <= 0 || product.status === 'out_of_stock') {
        notify('This creation is currently out of stock.', 'error');
        return;
      }

      const existing = cart.find((i) => i.product_id === product.id);
      const nextQty = Math.min(product.stock_quantity, (existing?.quantity || 0) + quantity);

      if (existing && existing.quantity >= product.stock_quantity) {
        notify(`Only ${product.stock_quantity} available in stock.`, 'info');
        return;
      }

      if (isSupabaseConfigured && supabase && user) {
        const cartId = await ensureCartId(user.id);
        if (cartId) {
          const { error } = await supabase
            .from('cart_items')
            .upsert(
              { cart_id: cartId, product_id: product.id, quantity: nextQty },
              { onConflict: 'cart_id,product_id' }
            );
          if (error) {
            notify(error.message, 'error');
            return;
          }
          await loadUserScopedData(user.id);
          notify(`Added "${product.name}" to your bag.`, 'success');
          setCartOpen(true);
          return;
        }
      }

      // Session-only cart for guests or preview mode (not replacing DB persistence)
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.product_id === product.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: nextQty };
          return copy;
        }
        return [...prev, { id: `session-${product.id}`, product_id: product.id, quantity: nextQty, product }];
      });
      notify(`Added "${product.name}" to your bag.`, 'success');
      setCartOpen(true);
    },
    [cart, loadUserScopedData, notify, user]
  );

  const updateCartQty = useCallback(
    async (productId: string, quantity: number) => {
      const target = cart.find((i) => i.product_id === productId);
      if (!target) return;
      if (quantity <= 0) {
        setCart((prev) => prev.filter((i) => i.product_id !== productId));
        if (isSupabaseConfigured && supabase && user) {
          await supabase.from('cart_items').delete().eq('id', target.id);
        }
        return;
      }
      const clamped = Math.min(quantity, target.product.stock_quantity);
      if (quantity > target.product.stock_quantity) {
        notify(`Only ${target.product.stock_quantity} available in stock.`, 'info');
      }

      setCart((prev) => prev.map((i) => (i.product_id === productId ? { ...i, quantity: clamped } : i)));

      if (isSupabaseConfigured && supabase && user) {
        await supabase.from('cart_items').update({ quantity: clamped }).eq('id', target.id);
      }
    },
    [cart, notify, user]
  );

  const removeFromCart = useCallback(
    async (productId: string) => {
      const target = cart.find((i) => i.product_id === productId);
      setCart((prev) => prev.filter((i) => i.product_id !== productId));
      if (isSupabaseConfigured && supabase && user && target) {
        await supabase.from('cart_items').delete().eq('id', target.id);
      }
    },
    [cart, user]
  );

  const clearCart = useCallback(async () => {
    setCart([]);
    if (isSupabaseConfigured && supabase && user) {
      const cartId = await ensureCartId(user.id);
      if (cartId) {
        await supabase.from('cart_items').delete().eq('cart_id', cartId);
      }
    }
  }, [user]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (isSupabaseConfigured && !user) {
        notify('Please sign in to save items to your wishlist.', 'info');
        setView('auth');
        return;
      }

      const exists = wishlistIds.includes(productId);
      setWishlistIds((prev) => (exists ? prev.filter((id) => id !== productId) : [...prev, productId]));

      if (isSupabaseConfigured && supabase && user) {
        if (exists) {
          await supabase.from('wishlists').delete().eq('user_id', user.id).eq('product_id', productId);
        } else {
          await supabase.from('wishlists').insert({ user_id: user.id, product_id: productId });
        }
      }

      notify(exists ? 'Removed from wishlist.' : 'Saved to wishlist.', 'success');
    },
    [notify, setView, user, wishlistIds]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      if (supabase && user) {
        await supabase.from('notifications').update({ is_read: true }).eq('id', id).eq('user_id', user.id);
      }
    },
    [user]
  );

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // Keep apiFetch referenced in context for future health checks if needed
  void apiFetch;

  return (
    <StoreContext.Provider
      value={{
        view,
        setView,
        selectedProductId,
        openProduct,
        catalogCategory,
        catalogQuery,
        openCatalog,
        supabaseReady: isSupabaseConfigured,
        user,
        authLoading,
        refreshProfile,
        signOut,
        categories,
        products,
        stores,
        catalogLoading,
        refreshCatalog,
        cart,
        cartOpen,
        setCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
        wishlistIds,
        toggleWishlist,
        notifications,
        unreadCount,
        markNotificationRead,
        refreshNotifications,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
