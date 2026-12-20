import { Heart, Plus, Star } from 'lucide-react';
import type { Product } from '@/types/database';
import { useStore } from '@/context/StoreContext';
import { SafeImage } from '@/components/common/SafeImage';
import { formatINR, getPrimaryImage } from '@/lib/format';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { openProduct, addToCart, wishlistIds, toggleWishlist } = useStore();
  const img = getPrimaryImage(product.images);
  const wished = wishlistIds.includes(product.id);
  const outOfStock = product.stock_quantity <= 0 || product.status === 'out_of_stock';

  return (
    <article className="group flex flex-col bg-[#FAF7F2] transition-transform duration-200 hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-sm bg-[#F3EDE3]">
        <button
          onClick={() => openProduct(product.id)}
          className="block w-full h-full cursor-pointer text-left"
          aria-label={`View ${product.name}`}
        >
          <SafeImage
            src={img}
            alt={product.name}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </button>

        <button
          onClick={() => toggleWishlist(product.id)}
          className={`absolute top-3 right-3 p-2 rounded-full transition-colors cursor-pointer ${
            wished
              ? 'bg-[#6B2737] text-[#FAF7F2]'
              : 'bg-[#FAF7F2]/90 text-[#5E4D42] hover:text-[#6B2737]'
          }`}
          aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
        >
          <Heart className="h-4 w-4" fill={wished ? 'currentColor' : 'none'} strokeWidth={1.7} />
        </button>
      </div>

      <div className="pt-4 flex-1 flex flex-col">
        <div className="flex items-center justify-between gap-2 text-xs text-[#78665A]">
          <span className="truncate">
            {product.category?.name || 'Handcrafted'}
            {product.store?.city ? ` · ${product.store.city}` : ''}
          </span>
          {product.review_count > 0 && (
            <span className="inline-flex items-center gap-1 tabular-nums shrink-0 text-[#5E4D42]">
              <Star className="h-3 w-3 text-[#9E7B3B]" fill="#9E7B3B" />
              {Number(product.average_rating).toFixed(1)}
            </span>
          )}
        </div>

        <button
          onClick={() => openProduct(product.id)}
          className="mt-1.5 text-left font-serif-display text-xl font-medium text-[#2B1E17] hover:text-[#6B2737] transition-colors leading-snug cursor-pointer"
        >
          {product.name}
        </button>

        <div className="mt-auto pt-3 flex items-center justify-between border-t border-[#E4DACD]/70">
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-medium tabular-nums text-[#2B1E17]">
              {formatINR(product.price)}
            </span>
            <span className="text-xs text-[#78665A]">
              {outOfStock ? 'Sold out' : product.stock_quantity <= product.low_stock_threshold ? `Only ${product.stock_quantity} left` : 'In stock'}
            </span>
          </div>

          <button
            onClick={() => addToCart(product, 1)}
            disabled={outOfStock}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#6B2737] hover:text-[#541E2B] disabled:text-[#A39488] cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{outOfStock ? 'Unavailable' : 'Add'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
