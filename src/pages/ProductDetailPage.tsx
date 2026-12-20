import { useState, useEffect } from 'react';
import { ArrowLeft, Heart, Minus, Plus, Star, Truck, Banknote, ShieldCheck } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { SafeImage } from '@/components/common/SafeImage';
import { formatINR, formatDate } from '@/lib/format';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { PREVIEW_REVIEWS } from '@/data/previewCatalog';
import { reviewSchema } from '@/lib/validation';
import type { Review } from '@/types/database';

export function ProductDetailPage() {
  const {
    products,
    selectedProductId,
    openCatalog,
    addToCart,
    wishlistIds,
    toggleWishlist,
    user,
    notify,
    setView,
  } = useStore();

  const product = products.find((p) => p.id === selectedProductId) || products[0];
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
    setQty(1);
    if (!product) return;
    if (!isSupabaseConfigured || !supabase) {
      setReviews(PREVIEW_REVIEWS[product.id] || []);
      return;
    }
    supabase
      .from('reviews')
      .select('*, customer:profiles(full_name)')
      .eq('product_id', product.id)
      .eq('is_visible', true)
      .order('created_at', { ascending: false })
      .then(({ data }) => setReviews((data || []) as Review[]));
  }, [product]);

  if (!product) {
    return (
      <main className="max-w-7xl mx-auto px-4 py-24 text-center">
        <p className="font-serif-display text-2xl">Product not found</p>
        <button onClick={() => openCatalog('all')} className="mt-4 text-sm text-[#6B2737] underline cursor-pointer">
          Return to shop
        </button>
      </main>
    );
  }

  const images = product.images && product.images.length > 0 ? product.images : [];
  const activeImg = images[activeImageIdx]?.image_url || null;
  const wished = wishlistIds.includes(product.id);
  const outOfStock = product.stock_quantity <= 0 || product.status === 'out_of_stock';

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = reviewSchema.safeParse({
      rating: reviewRating,
      title: reviewTitle.trim() || undefined,
      comment: reviewComment.trim(),
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'Check your review fields.', 'error');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      notify('Connect Supabase to submit verified buyer reviews.', 'info');
      return;
    }
    if (!user) {
      notify('Please sign in to review purchased pieces.', 'info');
      setView('auth');
      return;
    }

    setSubmittingReview(true);
    try {
      // Find eligible order item belonging to customer
      const { data: orderItems } = await supabase
        .from('order_items')
        .select('order_id, fulfillment_status, orders!inner(customer_id)')
        .eq('product_id', product.id)
        .eq('orders.customer_id', user.id)
        .in('fulfillment_status', ['Delivered', 'Confirmed', 'Processing', 'Shipped'])
        .limit(1);

      const eligibleOrderId = orderItems?.[0]?.order_id as string | undefined;
      if (!eligibleOrderId) {
        notify('Only customers who have purchased this creation can leave a review.', 'error');
        return;
      }

      const { error } = await supabase.from('reviews').insert({
        product_id: product.id,
        customer_id: user.id,
        order_id: eligibleOrderId,
        rating: parsed.data.rating,
        title: parsed.data.title || null,
        comment: parsed.data.comment,
      });

      if (error) {
        notify(error.message.includes('unique') ? 'You already reviewed this purchase.' : error.message, 'error');
        return;
      }

      setReviewTitle('');
      setReviewComment('');
      notify('Thank you for sharing your review.', 'success');
      const { data } = await supabase
        .from('reviews')
        .select('*, customer:profiles(full_name)')
        .eq('product_id', product.id)
        .eq('is_visible', true)
        .order('created_at', { ascending: false });
      setReviews((data || []) as Review[]);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        onClick={() => openCatalog('all')}
        className="inline-flex items-center gap-2 text-xs text-[#5E4D42] hover:text-[#2B1E17] mb-8 cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Collection</span>
      </button>

      {/* Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] w-full overflow-hidden rounded-sm bg-[#F3EDE3]">
            <SafeImage
              src={activeImg}
              alt={product.name}
              fallbackLabel={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImageIdx(idx)}
                  className={`w-20 h-20 rounded-sm overflow-hidden border-2 shrink-0 cursor-pointer ${
                    idx === activeImageIdx ? 'border-[#6B2737]' : 'border-transparent'
                  }`}
                >
                  <SafeImage src={img.image_url} alt={img.alt_text || product.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div>
            <p className="text-xs text-[#78665A]">
              {product.category?.name || 'Handcrafted'} · {product.store?.store_name || 'Craftora Artisan'}
              {product.store?.city ? ` · ${product.store.city}` : ''}
            </p>
            <h1 className="font-serif-display text-4xl font-medium text-[#2B1E17] mt-2 leading-tight">
              {product.name}
            </h1>
            <div className="mt-3 flex items-center gap-4">
              <span className="text-2xl font-medium tabular-nums text-[#2B1E17]">
                {formatINR(product.price)}
              </span>
              {product.review_count > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-[#5E4D42] tabular-nums">
                  <Star className="h-3.5 w-3.5 text-[#9E7B3B]" fill="#9E7B3B" />
                  {Number(product.average_rating).toFixed(1)} ({product.review_count} review{product.review_count === 1 ? '' : 's'})
                </span>
              )}
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#5E4D42]">
            {product.description}
          </p>

          {(product.materials || product.origin_city) && (
            <dl className="py-4 border-y border-[#E4DACD] space-y-2 text-xs">
              {product.materials && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[#78665A]">Materials</dt>
                  <dd className="text-[#2B1E17] text-right">{product.materials}</dd>
                </div>
              )}
              {product.origin_city && (
                <div className="flex justify-between gap-4">
                  <dt className="text-[#78665A]">Craft Origin</dt>
                  <dd className="text-[#2B1E17] text-right">{product.origin_city}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-[#78665A]">Availability</dt>
                <dd className={`text-right tabular-nums font-medium ${outOfStock ? 'text-[#9A2A2A]' : 'text-[#2F5D46]'}`}>
                  {outOfStock ? 'Out of stock' : `${product.stock_quantity} ready to dispatch`}
                </dd>
              </div>
            </dl>
          )}

          {/* Quantity & Actions */}
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center border border-[#D5C8B8] rounded-sm h-12">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3 h-full text-[#5E4D42] hover:bg-[#F3EDE3] cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-medium tabular-nums">{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(product.stock_quantity || 1, q + 1))}
                disabled={qty >= product.stock_quantity}
                className="px-3 h-full text-[#5E4D42] hover:bg-[#F3EDE3] disabled:opacity-30 cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              onClick={() => addToCart(product, qty)}
              disabled={outOfStock}
              className="flex-1 h-12 px-6 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm hover:bg-[#541E2B] disabled:bg-[#B7ACA2] transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {outOfStock ? 'Sold Out' : 'Add to Bag'}
            </button>

            <button
              onClick={() => toggleWishlist(product.id)}
              className={`h-12 w-12 border rounded-sm flex items-center justify-center transition-colors cursor-pointer ${
                wished
                  ? 'border-[#6B2737] bg-[#F4E9EC] text-[#6B2737]'
                  : 'border-[#D5C8B8] text-[#5E4D42] hover:border-[#6B2737]'
              }`}
              aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Heart className="h-4 w-4" fill={wished ? 'currentColor' : 'none'} />
            </button>
          </div>

          {/* Honest COD & Delivery terms */}
          <div className="space-y-2.5 pt-2 text-xs text-[#5E4D42]">
            <p className="flex items-center gap-2.5">
              <Banknote className="h-4 w-4 text-[#9E7B3B] shrink-0" />
              <span>Cash on Delivery only — pay {formatINR(product.price * qty)} when delivered.</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 text-[#9E7B3B] shrink-0" />
              <span>Complimentary pan-India shipping on orders above ₹1,499.</span>
            </p>
            <p className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#9E7B3B] shrink-0" />
              <span>Handcrafted directly by {product.store?.store_name || 'a verified Craftora artisan'}.</span>
            </p>
          </div>
        </div>
      </div>

      {/* Verified Buyer Reviews */}
      <section className="mt-20 pt-14 border-t border-[#E4DACD] grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-7 space-y-6">
          <h2 className="font-serif-display text-3xl font-medium text-[#2B1E17]">
            Customer Reviews ({reviews.length})
          </h2>

          {reviews.length === 0 ? (
            <p className="text-sm text-[#78665A]">
              No reviews yet. Verified customers can share their impressions once ordered.
            </p>
          ) : (
            <div className="divide-y divide-[#E4DACD]">
              {reviews.map((rev) => (
                <article key={rev.id} className="py-5 space-y-2">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className="h-3.5 w-3.5"
                          fill={star <= rev.rating ? '#9E7B3B' : 'none'}
                          stroke={star <= rev.rating ? '#9E7B3B' : '#D5C8B8'}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-[#78665A]">{formatDate(rev.created_at)}</span>
                  </div>
                  {rev.title && (
                    <h3 className="text-sm font-medium text-[#2B1E17]">{rev.title}</h3>
                  )}
                  <p className="text-sm text-[#5E4D42] leading-relaxed">{rev.comment}</p>
                  <p className="text-xs text-[#78665A]">
                    {rev.customer?.full_name || 'Verified Buyer'} · Verified Purchase
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <form onSubmit={handleReviewSubmit} className="p-6 bg-[#F3EDE3] border border-[#E4DACD] rounded-sm space-y-4">
            <h3 className="font-serif-display text-2xl text-[#2B1E17]">Write a Review</h3>
            <p className="text-xs text-[#5E4D42]">
              Only customers who purchased this item can post a review.
            </p>

            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1.5">Rating</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setReviewRating(s)}
                    className="p-1 cursor-pointer"
                    aria-label={`Rate ${s} star${s === 1 ? '' : 's'}`}
                  >
                    <Star
                      className="h-5 w-5"
                      fill={s <= reviewRating ? '#9E7B3B' : 'none'}
                      stroke={s <= reviewRating ? '#9E7B3B' : '#78665A'}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Headline (optional)</label>
              <input
                type="text"
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Lightweight and finely finished"
                className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm focus:border-[#6B2737] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2B1E17] mb-1">Your Review</label>
              <textarea
                rows={4}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share craftsmanship, finish, packaging, or sizing impressions..."
                className="w-full px-3 py-2 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm focus:border-[#6B2737] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 text-sm font-medium bg-[#2B1E17] text-[#FAF7F2] rounded-sm hover:bg-[#433025] disabled:opacity-50 cursor-pointer"
            >
              {submittingReview ? 'Submitting...' : 'Post Verified Review'}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
