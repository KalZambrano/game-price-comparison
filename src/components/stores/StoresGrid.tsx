import { useState, useEffect, useCallback } from "react";
import StoreCard from "./StoreCard";
import { MdOutlineShoppingCart } from "react-icons/md";
import { FaExclamationTriangle } from "react-icons/fa";

import {
  getDeals,
  getStores,
  getStoreBanner,
  getStoreName,
  type Store,
  type Deal,
} from "@/services/cheapshark";

const STORE_IDS = [1, 2, 3, 7, 11, 15, 21, 27];

export default function StoresGrid() {
  const [stores, setStores] = useState<Store[]>([]);
  const [dealsByStore, setDealsByStore] = useState<Record<number, Deal[]>>({});
  const [loadingByStore, setLoadingByStore] = useState<Record<number, boolean>>(
    () => Object.fromEntries(STORE_IDS.map((id) => [id, true]))
  );
  const [errorByStore, setErrorByStore] = useState<Record<number, boolean>>({});
  const [storesError, setStoresError] = useState(false);

  const fetchStoreDeals = useCallback(async (storeId: number) => {
    setLoadingByStore((prev) => ({ ...prev, [storeId]: true }));
    setErrorByStore((prev) => ({ ...prev, [storeId]: false }));

    try {
      const deals = await getDeals({
        storeID: storeId.toString(),
        pageSize: 7,
      });
      setDealsByStore((prev) => ({ ...prev, [storeId]: deals }));
    } catch (error) {
      console.error(`Error loading deals for store ${storeId}:`, error);
      setErrorByStore((prev) => ({ ...prev, [storeId]: true }));
    } finally {
      setLoadingByStore((prev) => ({ ...prev, [storeId]: false }));
    }
  }, []);

  const loadStores = useCallback(async () => {
    setStoresError(false);
    try {
      const storesData = await getStores();
      setStores(storesData);
    } catch (error) {
      console.error("Error loading stores:", error);
      setStoresError(true);
    }
  }, []);

  const init = useCallback(async () => {
    await Promise.all([
      loadStores(),
      Promise.allSettled(STORE_IDS.map((id) => fetchStoreDeals(id))),
    ]);
  }, [loadStores, fetchStoreDeals]);

  useEffect(() => {
    init();
  }, [init]);

  const allStoresFailed =
    storesError &&
    stores.length === 0 &&
    STORE_IDS.every((id) => errorByStore[id]);

  return (
    <section className="py-10 md:py-14 w-11/12 xl:w-4/6 mx-auto">
      {/* HEADER */}
      <h2 className="text-center text-2xl md:text-3xl font-semibold mb-10 flex items-center justify-center gap-3 text-zinc-100">
        <MdOutlineShoppingCart className="text-indigo-400" />
        Top Ofertas por Tienda
      </h2>

      {allStoresFailed ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-zinc-900/80 p-8 text-center max-w-lg mx-auto"
        >
          <FaExclamationTriangle
            className="mx-auto mb-3 text-3xl text-red-400"
            aria-hidden="true"
          />
          <p className="text-red-200 font-medium mb-4">
            No se pudieron cargar las tiendas
          </p>
          <button
            type="button"
            onClick={init}
            className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-400"
          >
            Reintentar
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {STORE_IDS.map((storeId) => (
            <StoreCard
              key={storeId}
              storeId={storeId}
              storeName={
                stores.length > 0
                  ? getStoreName(stores, storeId.toString())
                  : undefined
              }
              storeIcon={getStoreBanner(stores, storeId.toString())}
              deals={dealsByStore[storeId] ?? []}
              loading={loadingByStore[storeId] ?? true}
              error={errorByStore[storeId] ?? false}
              onRetry={() => fetchStoreDeals(storeId)}
            />
          ))}
        </div>
      )}

      {/* FOOTER */}
      <footer className="mt-14 text-center text-sm text-zinc-400">
        Muchas más tiendas y ofertas disponibles en la{" "}
        <a
          href="/"
          className="text-indigo-400 hover:text-indigo-300 underline underline-offset-4 transition"
        >
          página principal
        </a>
        .
      </footer>
    </section>
  );
}
