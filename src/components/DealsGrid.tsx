import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  getDealsPage,
  getStores,
  groupDealsByGame,
} from '../services/cheapshark';
import type { Deal, DealsParams, Store } from '../services/cheapshark';
import { GameCard } from './GameCard';
import { FilterBar } from './FilterBar';

const PAGE_SIZE = 60;

export const DealsGrid: React.FC = () => {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStore, setSelectedStore] = useState('');
  const [sortBy, setSortBy] = useState<string>('Deal Rating');
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const abortRef = useRef<AbortController | null>(null);
  const loadingRef = useRef(false);

  const storeMap = useMemo(
    () => new Map(stores.map((s) => [s.storeID, s])),
    [stores]
  );

  const groups = useMemo(() => groupDealsByGame(deals), [deals]);

  const loadStores = async () => {
    try {
      const storesData = await getStores();
      setStores(storesData);
    } catch (err) {
      console.error('Error loading stores:', err);
    }
  };

  const loadDeals = useCallback(
    async (reset = false, pageNumber?: number) => {
      if (!reset && loadingRef.current) return;

      if (reset && abortRef.current) {
        abortRef.current.abort();
      }

      const controller = new AbortController();
      abortRef.current = controller;
      loadingRef.current = true;
      setLoading(true);
      setError(null);

      try {
        const currentPage = reset
          ? 0
          : pageNumber !== undefined
            ? pageNumber
            : page;

        const { deals: dealsData, totalPages } = await getDealsPage(
          {
            storeID: selectedStore || undefined,
            sortBy: sortBy as DealsParams['sortBy'],
            pageSize: PAGE_SIZE,
            pageNumber: currentPage,
          },
          controller.signal
        );

        if (controller.signal.aborted) return;

        if (reset) {
          setDeals(dealsData);
          setPage(0);
        } else {
          setDeals((prev) => {
            const seen = new Set(prev.map((d) => d.dealID));
            const uniqueNew = dealsData.filter((d) => !seen.has(d.dealID));
            return [...prev, ...uniqueNew];
          });
          setPage(currentPage);
        }

        setHasMore(
          Number.isFinite(totalPages)
            ? currentPage + 1 < totalPages
            : dealsData.length === PAGE_SIZE
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('Error loading deals:', err);
        setError('No se pudieron cargar las ofertas');
      } finally {
        if (abortRef.current === controller) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
    },
    [selectedStore, sortBy, page]
  );

  useEffect(() => {
    loadStores();
  }, []);

  useEffect(() => {
    loadDeals(true);
    return () => {
      abortRef.current?.abort();
    };
  }, [selectedStore, sortBy]);

  useEffect(() => {
    const handleScroll = () => {
      if (loadingRef.current || !hasMore || error) return;
      const threshold = 300;
      const scrolledToBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.offsetHeight - threshold;
      if (scrolledToBottom) {
        loadDeals(false, page + 1);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [hasMore, error, page, loadDeals]);

  const loadMore = () => {
    if (loadingRef.current || !hasMore) return;
    loadDeals(false, page + 1);
  };

  return (
    <div>
      <FilterBar
        stores={stores}
        selectedStore={selectedStore}
        sortBy={sortBy}
        onStoreChange={setSelectedStore}
        onSortChange={setSortBy}
      />

      {loading && groups.length === 0 ? (
        <div
          className="flex justify-center items-center py-20"
          role="status"
          aria-live="polite"
          aria-label="Cargando ofertas"
        >
          <div
            className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500"
            aria-hidden="true"
          />
          <span className="sr-only">Cargando ofertas...</span>
        </div>
      ) : error && groups.length === 0 ? (
        <div
          role="alert"
          className="bg-gray-800/60 border border-red-500/40 rounded-xl p-8 text-center max-w-lg mx-auto my-12"
        >
          <p className="text-red-300 font-medium mb-4">{error}</p>
          <button
            type="button"
            onClick={() => loadDeals(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            Reintentar
          </button>
        </div>
      ) : !loading && !error && groups.length === 0 ? (
        <div className="bg-gray-800/50 border border-gray-700/60 rounded-xl p-8 text-center max-w-lg mx-auto my-12">
          <p className="text-gray-300">
            No hay ofertas disponibles para esta tienda
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
            {groups.map(({ best, offers }) => {
              const store = storeMap.get(best.storeID);
              return (
                <GameCard
                  key={best.gameID}
                  deal={best}
                  storeName={store?.storeName || 'Unknown Store'}
                  storeIcon={store?.images?.logo || ''}
                  extraStores={offers - 1}
                />
              );
            })}
          </div>

          {error && (
            <div className="text-center py-4">
              <p className="text-red-300 text-sm mb-3">{error}</p>
              <button
                type="button"
                onClick={loadMore}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-sm transition-colors"
              >
                Reintentar
              </button>
            </div>
          )}

          {hasMore && !error && (
            <div className="flex justify-center">
              {loading ? (
                <div
                  className="flex items-center space-x-2 py-6"
                  role="status"
                  aria-live="polite"
                  aria-label="Cargando más ofertas"
                >
                  <div
                    className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"
                    aria-hidden="true"
                  />
                  <span>Cargando...</span>
                </div>
              ) : (
                <button
                  onClick={loadMore}
                  disabled={loading}
                  className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-300"
                  aria-label="Cargar más ofertas"
                >
                  Cargar más
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
