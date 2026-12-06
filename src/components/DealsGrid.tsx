import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { FaExclamationTriangle, FaSearch } from 'react-icons/fa';
import {
  ApiError,
  getDealsPage,
  getStores,
  groupDealsByGame,
} from '../services/cheapshark';
import type { Deal, DealsParams, Store } from '../services/cheapshark';
import { GameCard } from './GameCard';
import {
  countAdvanced,
  DEFAULT_ADVANCED,
  DEFAULT_SORT,
  FilterBar,
  VALID_METACRITIC,
  VALID_PRICES,
  VALID_SORTS,
  VALID_STEAM_RATINGS,
  type AdvancedFilters,
} from './FilterBar';
import { GameCardSkeleton } from './skeleton/GameCardSkeleton';

const PAGE_SIZE = 60;
const INITIAL_SKELETON_COUNT = 12;
const PAGINATION_SKELETON_COUNT = 4;

function parseFiltersFromUrl(): {
  store: string;
  sort: string;
  advanced: AdvancedFilters;
} {
  const params = new URLSearchParams(window.location.search);
  const rawStore = params.get('store')?.trim() ?? '';
  const store = /^\d+$/.test(rawStore) ? rawStore : '';
  const rawSort = params.get('sort')?.trim() ?? '';
  const sort = VALID_SORTS.has(rawSort) ? rawSort : DEFAULT_SORT;

  const rawMaxPrice = params.get('maxPrice')?.trim() ?? '';
  const maxPrice = VALID_PRICES.has(rawMaxPrice) ? rawMaxPrice : '';

  const rawSteam = params.get('steam')?.trim() ?? '';
  const steamRating = VALID_STEAM_RATINGS.has(rawSteam) ? rawSteam : '';

  const rawMc = params.get('mc')?.trim() ?? '';
  const metacritic = VALID_METACRITIC.has(rawMc) ? rawMc : '';

  const aaa = params.get('aaa') === '1';

  return {
    store,
    sort,
    advanced: { maxPrice, steamRating, metacritic, aaa },
  };
}

function syncFiltersToUrl(
  store: string,
  sort: string,
  advanced: AdvancedFilters
) {
  const url = new URL(window.location.href);
  if (store) {
    url.searchParams.set('store', store);
  } else {
    url.searchParams.delete('store');
  }

  if (sort && sort !== DEFAULT_SORT) {
    url.searchParams.set('sort', sort);
  } else {
    url.searchParams.delete('sort');
  }

  if (advanced.maxPrice !== '') {
    url.searchParams.set('maxPrice', advanced.maxPrice);
  } else {
    url.searchParams.delete('maxPrice');
  }

  if (advanced.steamRating !== '') {
    url.searchParams.set('steam', advanced.steamRating);
  } else {
    url.searchParams.delete('steam');
  }

  if (advanced.metacritic !== '') {
    url.searchParams.set('mc', advanced.metacritic);
  } else {
    url.searchParams.delete('mc');
  }

  if (advanced.aaa) {
    url.searchParams.set('aaa', '1');
  } else {
    url.searchParams.delete('aaa');
  }

  if (url.search !== window.location.search) {
    window.history.pushState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }
}

export const DealsGrid: React.FC = () => {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [isResetting, setIsResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedStore, setSelectedStore] = useState('');
  const [sortBy, setSortBy] = useState<string>(DEFAULT_SORT);
  const [advanced, setAdvanced] = useState<AdvancedFilters>(DEFAULT_ADVANCED);
  const [filtersReady, setFiltersReady] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const abortRef = useRef<AbortController | null>(null);
  const loadingRef = useRef(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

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
      if (reset) {
        setIsResetting(true);
      }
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
            upperPrice:
              advanced.maxPrice !== '' ? Number(advanced.maxPrice) : undefined,
            steamRating: advanced.steamRating
              ? Number(advanced.steamRating)
              : undefined,
            metacritic: advanced.metacritic
              ? Number(advanced.metacritic)
              : undefined,
            AAA: advanced.aaa ? true : undefined,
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
        if (err instanceof ApiError && err.status === 429) {
          setError(
            'Demasiadas peticiones seguidas. Espera unos segundos e inténtalo de nuevo.'
          );
        } else {
          setError(
            'No se pudieron cargar las ofertas. Revisa tu conexión e inténtalo de nuevo.'
          );
        }
      } finally {
        if (abortRef.current === controller) {
          loadingRef.current = false;
          setLoading(false);
          setIsResetting(false);
        }
      }
    },
    [
      selectedStore,
      sortBy,
      advanced.maxPrice,
      advanced.steamRating,
      advanced.metacritic,
      advanced.aaa,
      page,
    ]
  );

  useEffect(() => {
    loadStores();
  }, []);

  useEffect(() => {
    const applyFromUrl = () => {
      const { store, sort, advanced: nextAdvanced } = parseFiltersFromUrl();
      setSelectedStore(store);
      setSortBy(sort);
      setAdvanced(nextAdvanced);
    };

    applyFromUrl();
    setFiltersReady(true);

    window.addEventListener('popstate', applyFromUrl);
    return () => window.removeEventListener('popstate', applyFromUrl);
  }, []);

  useEffect(() => {
    if (!filtersReady) return;
    loadDeals(true);
    return () => {
      abortRef.current?.abort();
    };
  }, [
    filtersReady,
    selectedStore,
    sortBy,
    advanced.maxPrice,
    advanced.steamRating,
    advanced.metacritic,
    advanced.aaa,
  ]);

  useEffect(() => {
    if (
      !hasMore ||
      error ||
      isResetting ||
      groups.length === 0 ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingRef.current) {
          loadDeals(false, page + 1);
        }
      },
      { rootMargin: '400px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, error, isResetting, groups.length, page, loadDeals]);

  const handleStoreChange = (nextStore: string) => {
    setSelectedStore(nextStore);
    syncFiltersToUrl(nextStore, sortBy, advanced);
  };

  const handleSortChange = (nextSort: string) => {
    setSortBy(nextSort);
    syncFiltersToUrl(selectedStore, nextSort, advanced);
  };

  const handleAdvancedChange = (nextAdvanced: AdvancedFilters) => {
    setAdvanced(nextAdvanced);
    syncFiltersToUrl(selectedStore, sortBy, nextAdvanced);
  };

  const handleResetFilters = () => {
    setSelectedStore('');
    setSortBy(DEFAULT_SORT);
    setAdvanced(DEFAULT_ADVANCED);
    syncFiltersToUrl('', DEFAULT_SORT, DEFAULT_ADVANCED);
  };

  const loadMore = () => {
    if (loadingRef.current || !hasMore) return;
    loadDeals(false, page + 1);
  };

  const hasAdvancedFilters = countAdvanced(advanced) > 0;
  const hasActiveFilters =
    selectedStore !== '' || sortBy !== DEFAULT_SORT || hasAdvancedFilters;
  const selectedStoreName = selectedStore
    ? storeMap.get(selectedStore)?.storeName
    : undefined;

  return (
    <div>
      <FilterBar
        stores={stores}
        selectedStore={selectedStore}
        sortBy={sortBy}
        advanced={advanced}
        onStoreChange={handleStoreChange}
        onSortChange={handleSortChange}
        onAdvancedChange={handleAdvancedChange}
        onReset={handleResetFilters}
      />

      {(loading && groups.length === 0) || isResetting ? (
        <div role="status" aria-live="polite" aria-label="Cargando ofertas">
          <span className="sr-only">Cargando ofertas...</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
            {Array.from({ length: INITIAL_SKELETON_COUNT }).map((_, i) => (
              <GameCardSkeleton key={i} />
            ))}
          </div>
        </div>
      ) : error && groups.length === 0 ? (
        <div
          role="alert"
          className="bg-gray-800/60 border border-red-500/40 rounded-xl p-8 text-center max-w-lg mx-auto my-12"
        >
          <FaExclamationTriangle
            className="mx-auto mb-4 text-3xl text-red-400"
            aria-hidden="true"
          />
          <p className="text-red-200 font-medium mb-6">{error}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => loadDeals(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              Reintentar
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="border border-gray-600 hover:border-gray-500 text-gray-200 px-5 py-2.5 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>
      ) : !loading && !error && groups.length === 0 ? (
        <div className="bg-gray-800/50 border border-gray-700/60 rounded-xl p-8 md:p-10 text-center max-w-xl mx-auto my-12">
          <div className="mx-auto mb-5 grid place-content-center h-14 w-14 rounded-full bg-gray-900/70 border border-gray-700/60 text-blue-400">
            <FaSearch className="text-xl" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">
            No se encontraron ofertas
          </h2>
          <p className="text-gray-400 mb-6">
            {hasAdvancedFilters
              ? 'No hay ofertas que coincidan con los filtros seleccionados.'
              : selectedStore
                ? selectedStoreName
                  ? `No hay ofertas disponibles para ${selectedStoreName} en este momento.`
                  : 'No hay ofertas disponibles para la tienda seleccionada en este momento.'
                : 'No hay ofertas disponibles en este momento.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              {hasAdvancedFilters ? 'Limpiar filtros' : 'Ver todas las tiendas'}
            </button>
          )}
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

            {loading &&
              !isResetting &&
              Array.from({ length: PAGINATION_SKELETON_COUNT }).map((_, i) => (
                <GameCardSkeleton key={`more-skeleton-${i}`} />
              ))}
          </div>

          {loading && !isResetting && (
            <span className="sr-only" role="status" aria-live="polite">
              Cargando más ofertas...
            </span>
          )}

          {error && (
            <div
              role="alert"
              className="mx-auto my-4 max-w-md rounded-xl border border-red-500/40 bg-gray-800/70 px-5 py-4 text-center"
            >
              <div className="flex items-center justify-center gap-2 text-red-300 text-sm mb-3">
                <FaExclamationTriangle className="shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={loadMore}
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                Reintentar
              </button>
            </div>
          )}

          {hasMore && !error && (
            <div>
              <div ref={sentinelRef} className="h-1 w-full" aria-hidden="true" />
              {!loading && (
                <div className="flex justify-center mt-6">
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loading}
                    className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-300"
                    aria-label="Cargar más ofertas"
                  >
                    Cargar más
                  </button>
                </div>
              )}
            </div>
          )}

          {!hasMore && !loading && !error && groups.length > 0 && (
            <p className="text-center text-sm text-gray-500 py-6">
              Has llegado al final de las ofertas
            </p>
          )}
        </>
      )}
    </div>
  );
};
