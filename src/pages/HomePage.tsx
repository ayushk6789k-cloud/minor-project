import { ArrowRight } from 'lucide-react';
import { useStore } from '@/context/StoreContext';
import { ProductCard } from '@/components/product/ProductCard';
import { SafeImage } from '@/components/common/SafeImage';
import { HERO_IMAGE } from '@/data/previewCatalog';

export function HomePage() {
  const { products, categories, stores, openCatalog, setView, catalogLoading } = useStore();
  const featuredProducts = products.filter((p) => p.is_featured).slice(0, 6);
  const displayProducts = featuredProducts.length > 0 ? featuredProducts : products.slice(0, 6);

  return (
    <main className="bg-[#FAF7F2]">
      {/* 1. Storefront Hero — Single focal anchor */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-14 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            <p className="text-xs tracking-wide text-[#9E7B3B] font-medium">
              Indian Artisan Marketplace · Cash on Delivery
            </p>
            <h1 className="font-serif-display text-5xl sm:text-6xl leading-[1.05] font-medium text-[#2B1E17]">
              Every Creation Has a Story.
            </h1>
            <p className="text-[15px] leading-relaxed text-[#5E4D42] max-w-md">
              Discover small-batch brass jewellery, hand-stitched leather bags, ceramic cuffs, and botanical hair pieces crafted directly by independent artisans and student studios across India.
            </p>
            <div className="flex flex-wrap items-center gap-6 pt-2">
              <button
                onClick={() => openCatalog('all')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#6B2737] text-[#FAF7F2] text-sm font-medium rounded-sm hover:bg-[#541E2B] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Explore Collection</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => setView('sell')}
                className="text-sm text-[#2B1E17] border-b border-[#2B1E17]/40 pb-0.5 hover:border-[#6B2737] hover:text-[#6B2737] transition-colors cursor-pointer whitespace-nowrap"
              >
                Apply as an Artisan
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-full min-h-[340px] lg:min-h-[470px] overflow-hidden rounded-sm bg-[#EFE7DC]">
              <SafeImage
                src={HERO_IMAGE}
                alt="Curated Indian handcrafted brass jhumkas, woven cane clutch, beaded bracelet, and terracotta silk ribbon"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Clean 4-column editorial category strip below hero split */}
        <div className="mt-12 pt-8 border-t border-[#E4DACD] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6">
          {categories.slice(0, 5).map((cat) => (
            <button
              key={cat.id}
              onClick={() => openCatalog(cat.slug)}
              className="group text-left cursor-pointer"
            >
              <p className="font-serif-display text-xl text-[#2B1E17] group-hover:text-[#6B2737] transition-colors">
                {cat.name}
              </p>
              <p className="text-xs text-[#78665A] mt-1 line-clamp-1">
                {cat.description}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 2. Featured Collection Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-t border-[#E4DACD]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs text-[#9E7B3B] font-medium mb-2">Curated Selection</p>
            <h2 className="font-serif-display text-3xl sm:text-4xl font-medium text-[#2B1E17]">
              Signature Handcrafted Creations
            </h2>
          </div>
          <button
            onClick={() => openCatalog('all')}
            className="text-sm text-[#6B2737] hover:text-[#541E2B] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <span>View all {products.length} pieces</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {catalogLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3].map((n) => (
              <div key={n} className="space-y-3 animate-pulse">
                <div className="aspect-[4/3] bg-[#EFE7DC] rounded-sm" />
                <div className="h-4 bg-[#EFE7DC] w-1/3" />
                <div className="h-6 bg-[#EFE7DC] w-3/4" />
              </div>
            ))}
          </div>
        ) : displayProducts.length === 0 ? (
          <div className="py-16 text-center bg-[#F3EDE3] rounded-sm border border-[#E4DACD]">
            <p className="font-serif-display text-2xl text-[#2B1E17]">New artisan collections arriving soon</p>
            <p className="text-sm text-[#5E4D42] mt-2">
              Approved sellers can add their first handcrafted creations from the Seller Studio.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {displayProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* 3. Craftsmanship, Artisans & Proof */}
      <section className="bg-[#F3EDE3] border-t border-[#E4DACD]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs text-[#9E7B3B] font-medium">Why Craftora</p>
              <h2 className="font-serif-display text-3xl sm:text-4xl font-medium text-[#2B1E17]">
                Made slowly. Delivered honestly. Paid at your door.
              </h2>
              <p className="text-sm leading-relaxed text-[#5E4D42]">
                Every seller on Craftora is reviewed and approved before listing. Orders are fulfilled directly by the studio that made them, with straightforward Cash on Delivery across India.
              </p>

              <dl className="pt-4 space-y-4 border-t border-[#D5C8B8]">
                <div>
                  <dt className="text-sm font-medium text-[#2B1E17]">Direct to Independent Makers</dt>
                  <dd className="text-xs text-[#5E4D42] mt-0.5">No wholesale middlemen — support student creators and regional craft families directly.</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-[#2B1E17]">Cash on Delivery Only</dt>
                  <dd className="text-xs text-[#5E4D42] mt-0.5">Inspect your order arrival first and pay the exact INR total in cash upon delivery.</dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-[#2B1E17]">Verified Reviews & Stock Accuracy</dt>
                  <dd className="text-xs text-[#5E4D42] mt-0.5">Inventory updates atomically at checkout and only verified buyers may review pieces.</dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between gap-10">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {stores.slice(0, 4).map((store) => (
                  <div
                    key={store.id}
                    className="p-6 bg-[#FAF7F2] border border-[#E4DACD] rounded-sm flex flex-col justify-between"
                  >
                    <div>
                      <p className="text-xs text-[#78665A]">
                        {store.city}, {store.state}
                      </p>
                      <h3 className="font-serif-display text-2xl text-[#2B1E17] mt-1">
                        {store.store_name}
                      </h3>
                      <p className="text-xs text-[#6B2737] mt-1 font-medium">
                        {store.craft_specialty}
                      </p>
                      <p className="text-xs text-[#5E4D42] leading-relaxed mt-3 line-clamp-3">
                        {store.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <blockquote className="pt-6 border-t border-[#D5C8B8]">
                <p className="font-serif-display text-2xl italic text-[#2B1E17] leading-snug">
                  “The pearl jhumkas arrived wrapped in handloom cloth with a note from Jaipur, and paying Cash on Delivery made ordering from a new studio effortless.”
                </p>
                <footer className="mt-3 text-xs text-[#78665A]">
                  Meera Kulkarni · Verified Buyer, Pune · Ordered from Kala Brass Atelier
                </footer>
              </blockquote>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
