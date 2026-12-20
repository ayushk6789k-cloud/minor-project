import { ArrowRight } from 'lucide-react';
import { useStore } from '@/context/StoreContext';

export function ArtisansPage() {
  const { stores, products, openCatalog, setView } = useStore();

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 min-h-[70vh]">
      <div className="max-w-2xl mb-14">
        <p className="text-xs text-[#9E7B3B] font-medium mb-2">Independent Makers</p>
        <h1 className="font-serif-display text-4xl sm:text-5xl font-medium text-[#2B1E17]">
          Studios Behind Craftora
        </h1>
        <p className="text-sm text-[#5E4D42] mt-4 leading-relaxed">
          Every artisan and student workshop listed here passes manual review by our moderation team. Orders ship directly from their bench to your doorstep.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {stores.map((store) => {
          const count = products.filter((p) => p.store_id === store.id).length;
          return (
            <article
              key={store.id}
              className="p-8 bg-[#F3EDE3]/60 border border-[#E4DACD] rounded-sm flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <p className="text-xs text-[#78665A]">
                  {store.city}, {store.state} · {count} active listing{count === 1 ? '' : 's'}
                </p>
                <h2 className="font-serif-display text-3xl text-[#2B1E17]">
                  {store.store_name}
                </h2>
                <p className="text-xs font-medium text-[#6B2737]">{store.craft_specialty}</p>
                <p className="text-sm text-[#5E4D42] leading-relaxed">{store.description}</p>
              </div>
              <button
                onClick={() => openCatalog('all', store.store_name)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2B1E17] hover:text-[#6B2737] self-start cursor-pointer"
              >
                <span>Browse creations</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </article>
          );
        })}
      </div>

      <div className="mt-16 p-10 bg-[#2B1E17] text-[#FAF7F2] rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <h3 className="font-serif-display text-3xl">Are you an independent maker or student creator?</h3>
          <p className="text-sm text-[#D5C8B8] mt-1">
            Apply to open your Craftora studio. Applications are reviewed directly by our admin team.
          </p>
        </div>
        <button
          onClick={() => setView('sell')}
          className="px-6 py-3 bg-[#FAF7F2] text-[#2B1E17] text-sm font-medium rounded-sm hover:bg-[#E4DACD] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Apply to Sell
        </button>
      </div>
    </main>
  );
}
