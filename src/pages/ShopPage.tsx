import { useState, useMemo, useEffect } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { ProductCard } from '@/components/product/ProductCard';

export function ShopPage() {
  const { products, categories, catalogCategory, catalogQuery, catalogLoading } = useStore();
  const [query, setQuery] = useState(catalogQuery);
  const [selectedCategory, setSelectedCategory] = useState(catalogCategory);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'rating'>('newest');

  useEffect(() => {
    setSelectedCategory(catalogCategory);
    setQuery(catalogQuery);
  }, [catalogCategory, catalogQuery]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : 0;
    const max = maxPrice ? Number(maxPrice) : Infinity;

    const result = products.filter((p) => {
      if (selectedCategory !== 'all' && p.category?.slug !== selectedCategory) return false;
      if (p.price < min || p.price > max) return false;
      if (q) {
        const hay = `${p.name} ${p.description} ${p.materials || ''} ${p.store?.store_name || ''} ${p.category?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...result].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'rating') return b.average_rating - a.average_rating;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [products, query, selectedCategory, minPrice, maxPrice, sortBy]);

  const clearFilters = () => {
    setQuery('');
    setSelectedCategory('all');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('newest');
  };

  const hasFilters = Boolean(query || selectedCategory !== 'all' || minPrice || maxPrice || sortBy !== 'newest');

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 min-h-[70vh]">
      <div className="border-b border-[#E4DACD] pb-8 mb-8">
        <p className="text-xs text-[#9E7B3B] font-medium mb-2">Handcrafted Catalog</p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h1 className="font-serif-display text-4xl sm:text-5xl font-medium text-[#2B1E17]">
            {selectedCategory === 'all'
              ? 'All Creations'
              : categories.find((c) => c.slug === selectedCategory)?.name || 'Collection'}
          </h1>
          <p className="text-sm text-[#78665A] tabular-nums">
            {filteredProducts.length} piece{filteredProducts.length === 1 ? '' : 's'} available
          </p>
        </div>
      </div>

      {/* Category Filter Tabs (Interactive functional buttons) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6 border-b border-[#E4DACD]/70">
        <button
          onClick={() => setSelectedCategory('all')}
          className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-[#2B1E17] text-[#FAF7F2]'
              : 'bg-[#F3EDE3] text-[#5E4D42] hover:bg-[#E4DACD]'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.slug)}
            className={`px-3.5 py-2 text-xs font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === cat.slug
                ? 'bg-[#2B1E17] text-[#FAF7F2]'
                : 'bg-[#F3EDE3] text-[#5E4D42] hover:bg-[#E4DACD]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Search, Price Range & Sort Toolbar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-10 items-center">
        <div className="md:col-span-5 relative">
          <Search className="h-4 w-4 text-[#78665A] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, material, or artisan..."
            className="w-full pl-9 pr-4 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm text-[#2B1E17] placeholder:text-[#78665A] focus:border-[#6B2737] focus:outline-none"
          />
        </div>

        <div className="md:col-span-4 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#78665A] shrink-0" />
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="Min ₹"
            aria-label="Minimum price in rupees"
            className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm tabular-nums focus:border-[#6B2737] focus:outline-none"
          />
          <span className="text-xs text-[#78665A]">to</span>
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="Max ₹"
            aria-label="Maximum price in rupees"
            className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm tabular-nums focus:border-[#6B2737] focus:outline-none"
          />
        </div>

        <div className="md:col-span-3 flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="w-full px-3 py-2.5 text-sm bg-[#FAF7F2] border border-[#D5C8B8] rounded-sm text-[#2B1E17] focus:border-[#6B2737] focus:outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>

          {hasFilters && (
            <button
              onClick={clearFilters}
              className="p-2.5 border border-[#D5C8B8] rounded-sm text-[#5E4D42] hover:bg-[#F3EDE3] shrink-0 cursor-pointer"
              aria-label="Clear all filters"
              title="Clear all filters"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {catalogLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="space-y-3 animate-pulse">
              <div className="aspect-[4/3] bg-[#EFE7DC] rounded-sm" />
              <div className="h-4 bg-[#EFE7DC] w-1/3" />
              <div className="h-6 bg-[#EFE7DC] w-3/4" />
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="py-20 text-center border border-[#E4DACD] bg-[#F3EDE3]/60 rounded-sm space-y-3">
          <p className="font-serif-display text-2xl text-[#2B1E17]">No matching pieces found</p>
          <p className="text-sm text-[#5E4D42]">
            Try broadening your price range or clearing your search filters.
          </p>
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="mt-2 px-5 py-2 text-xs font-medium bg-[#2B1E17] text-[#FAF7F2] rounded-sm cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </main>
  );
}
