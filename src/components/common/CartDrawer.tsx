import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { SafeImage } from '@/components/common/SafeImage';
import { formatINR, getPrimaryImage, computeShipping, FREE_DELIVERY_THRESHOLD } from '@/lib/format';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    cartSubtotal,
    setView,
    openCatalog,
  } = useStore();

  if (!cartOpen) return null;

  const shipping = computeShipping(cartSubtotal);
  const total = cartSubtotal + shipping;
  const remainingForFree = Math.max(0, FREE_DELIVERY_THRESHOLD - cartSubtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div
        className="fixed inset-0 bg-[#2B1E17]/40 backdrop-blur-[2px] transition-opacity"
        onClick={() => setCartOpen(false)}
      />

      <aside className="relative w-full max-w-md bg-[#FAF7F2] h-full shadow-2xl border-l border-[#E4DACD] flex flex-col">
        <div className="px-6 py-5 border-b border-[#E4DACD] flex items-center justify-between">
          <div>
            <h2 className="font-serif-display text-2xl font-medium text-[#2B1E17]">Shopping Bag</h2>
            <p className="text-xs text-[#78665A] mt-0.5">
              Cash on Delivery · Verified Indian makers
            </p>
          </div>
          <button
            onClick={() => setCartOpen(false)}
            className="p-2 text-[#5E4D42] hover:text-[#2B1E17] cursor-pointer"
            aria-label="Close bag"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.length > 0 && (
          <div className="px-6 py-3 bg-[#F3EDE3] border-b border-[#E4DACD]">
            {remainingForFree > 0 ? (
              <p className="text-xs text-[#5E4D42]">
                Add <span className="font-medium tabular-nums text-[#2B1E17]">{formatINR(remainingForFree)}</span> more for free pan-India shipping.
              </p>
            ) : (
              <p className="text-xs text-[#2F5D46] font-medium">
                Your order qualifies for complimentary pan-India delivery.
              </p>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag className="h-10 w-10 text-[#9E7B3B]/60 mx-auto" strokeWidth={1.3} />
              <p className="font-serif-display text-xl text-[#2B1E17]">Your bag is currently empty</p>
              <p className="text-sm text-[#78665A]">
                Explore handcrafted jewellery, leather bags, and hair accessories made in small batches.
              </p>
              <button
                onClick={() => { setCartOpen(false); openCatalog('all'); }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#6B2737] text-[#FAF7F2] rounded-sm hover:bg-[#541E2B] cursor-pointer"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const img = getPrimaryImage(item.product.images);
              return (
                <div key={item.product_id} className="flex gap-4 pb-5 border-b border-[#E4DACD]/80">
                  <div className="w-20 h-20 rounded-sm overflow-hidden bg-[#F3EDE3] shrink-0">
                    <SafeImage
                      src={img}
                      alt={item.product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-[#78665A] truncate">
                          {item.product.store?.store_name || 'Craftora Artisan'}
                        </p>
                        <h3 className="text-sm font-medium text-[#2B1E17] leading-snug">
                          {item.product.name}
                        </h3>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.product_id)}
                        className="p-1 text-[#78665A] hover:text-[#9A2A2A] cursor-pointer"
                        aria-label={`Remove ${item.product.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#D5C8B8] rounded-sm">
                        <button
                          onClick={() => updateCartQty(item.product_id, item.quantity - 1)}
                          className="p-1.5 text-[#5E4D42] hover:bg-[#F3EDE3] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-xs font-medium tabular-nums text-[#2B1E17]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateCartQty(item.product_id, item.quantity + 1)}
                          disabled={item.quantity >= item.product.stock_quantity}
                          className="p-1.5 text-[#5E4D42] hover:bg-[#F3EDE3] disabled:opacity-30 cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-medium tabular-nums text-[#2B1E17]">
                        {formatINR(item.product.price * item.quantity)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#78665A] mt-1.5 tabular-nums">
                      {item.product.stock_quantity} in stock
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className="px-6 py-5 border-t border-[#E4DACD] bg-[#F3EDE3]/60 space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5E4D42]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between text-[#5E4D42]">
                <span>Delivery</span>
                <span className="tabular-nums">{shipping === 0 ? 'Free' : formatINR(shipping)}</span>
              </div>
              <div className="flex justify-between font-medium text-[#2B1E17] pt-2 border-t border-[#E4DACD]">
                <span>Payable on Delivery (COD)</span>
                <span className="tabular-nums text-base">{formatINR(total)}</span>
              </div>
            </div>

            <button
              onClick={() => { setCartOpen(false); setView('checkout'); }}
              className="w-full py-3 px-4 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm hover:bg-[#541E2B] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Proceed to COD Checkout</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
