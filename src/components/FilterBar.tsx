import React, { useEffect, useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import type { Store } from "../services/cheapshark";

export const DEFAULT_SORT = "Deal Rating";

export const SORT_OPTIONS = [
  { value: "Deal Rating", label: "Mejor oferta" },
  { value: "Savings", label: "Mayor descuento" },
  { value: "Price", label: "Precio más bajo" },
  { value: "Release", label: "Más reciente" },
  { value: "Title", label: "Título A-Z" },
] as const;

export const PRICE_OPTIONS = [
  { value: "", label: "Cualquier precio" },
  { value: "0", label: "Gratis" },
  { value: "5", label: "Hasta $5" },
  { value: "10", label: "Hasta $10" },
  { value: "15", label: "Hasta $15" },
  { value: "25", label: "Hasta $25" },
  { value: "50", label: "Hasta $50" },
] as const;

export const STEAM_RATING_OPTIONS = [
  { value: "", label: "Cualquiera" },
  { value: "70", label: "70% o más" },
  { value: "80", label: "80% o más" },
  { value: "90", label: "90% o más" },
] as const;

export const METACRITIC_OPTIONS = [
  { value: "", label: "Cualquiera" },
  { value: "70", label: "70 o más" },
  { value: "80", label: "80 o más" },
  { value: "90", label: "90 o más" },
] as const;

export interface AdvancedFilters {
  maxPrice: string;
  steamRating: string;
  metacritic: string;
  aaa: boolean;
}

export const DEFAULT_ADVANCED: AdvancedFilters = {
  maxPrice: "",
  steamRating: "",
  metacritic: "",
  aaa: false,
};

export const VALID_SORTS = new Set<string>(SORT_OPTIONS.map((o) => o.value));
export const VALID_PRICES = new Set<string>(PRICE_OPTIONS.map((o) => o.value));
export const VALID_STEAM_RATINGS = new Set<string>(
  STEAM_RATING_OPTIONS.map((o) => o.value)
);
export const VALID_METACRITIC = new Set<string>(
  METACRITIC_OPTIONS.map((o) => o.value)
);

export const countAdvanced = (f: AdvancedFilters) =>
  [f.maxPrice !== "", f.steamRating !== "", f.metacritic !== "", f.aaa].filter(
    Boolean
  ).length;

interface FilterBarProps {
  stores: Store[];
  selectedStore: string;
  sortBy: string;
  advanced: AdvancedFilters;
  onStoreChange: (storeId: string) => void;
  onSortChange: (sort: string) => void;
  onAdvancedChange: (next: AdvancedFilters) => void;
  onReset?: () => void;
}

const selectClasses = `
  w-full px-4 py-2.5 rounded-xl
  bg-gray-800/80 text-gray-100
  border border-gray-700/70
  focus:outline-none focus:ring-2 focus:ring-blue-500/70 focus:ring-offset-1 focus:ring-offset-gray-900
  transition-all duration-200 ease-in-out
  hover:bg-gray-800/90 hover:border-gray-600/80
  cursor-pointer
`;

export const FilterBar: React.FC<FilterBarProps> = ({
  stores,
  selectedStore,
  sortBy,
  advanced,
  onStoreChange,
  onSortChange,
  onAdvancedChange,
  onReset,
}) => {
  const [open, setOpen] = useState(false);

  const activeAdvancedCount = countAdvanced(advanced);
  const activeStores = stores.filter((store) => store.isActive === 1);
  const hasActiveFilters =
    selectedStore !== "" || sortBy !== DEFAULT_SORT || activeAdvancedCount > 0;

  useEffect(() => {
    if (activeAdvancedCount > 0) {
      setOpen(true);
    }
  }, [activeAdvancedCount]);

  return (
    <div className="bg-gradient-to-br from-gray-900/95 to-gray-800/95 backdrop-blur-lg rounded-xl border border-gray-700/50 shadow-xl p-5 mb-8 transition-all duration-300 hover:shadow-2xl hover:border-gray-600/50">
      <div
        className="grid grid-cols-1 md:grid-cols-2 gap-4"
        role="region"
        aria-label="Filtros de búsqueda"
      >
        {/* TIENDA */}
        <div>
          <label
            htmlFor="store-select"
            className="block text-sm font-semibold text-gray-100 mb-2.5"
          >
            Tienda
          </label>
          <select
            id="store-select"
            value={selectedStore}
            onChange={(e) => onStoreChange(e.target.value)}
            className={selectClasses}
            aria-label="Seleccionar tienda"
          >
            <option value="">Todas las tiendas</option>
            {activeStores.map((store) => (
              <option key={store.storeID} value={store.storeID}>
                {store.storeName}
              </option>
            ))}
          </select>
        </div>

        {/* ORDEN */}
        <div>
          <label
            htmlFor="sort-select"
            className="block text-sm font-semibold text-gray-100 mb-2.5"
          >
            Ordenar por
          </label>
          <select
            id="sort-select"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className={selectClasses}
            aria-label="Ordenar por criterio"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls="advanced-filters"
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-300 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/70 rounded-lg px-2 py-1 -ml-2"
        >
          <span>Más filtros</span>
          {activeAdvancedCount > 0 && (
            <span className="bg-blue-500/20 text-blue-300 rounded-full px-2 py-0.5 text-xs font-semibold">
              {activeAdvancedCount}
            </span>
          )}
          <FaChevronDown
            className={`text-xs transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        {hasActiveFilters && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="text-xs text-blue-400 hover:text-blue-300 underline underline-offset-4 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/70 rounded"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {open && (
        <div
          id="advanced-filters"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4 pt-4 border-t border-gray-700/50"
        >
          <div>
            <label
              htmlFor="price-select"
              className="block text-sm font-semibold text-gray-100 mb-2"
            >
              Precio máximo
            </label>
            <select
              id="price-select"
              value={advanced.maxPrice}
              onChange={(e) =>
                onAdvancedChange({ ...advanced, maxPrice: e.target.value })
              }
              className={selectClasses}
            >
              {PRICE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="steam-select"
              className="block text-sm font-semibold text-gray-100 mb-2"
            >
              Valoración Steam
            </label>
            <select
              id="steam-select"
              value={advanced.steamRating}
              onChange={(e) =>
                onAdvancedChange({ ...advanced, steamRating: e.target.value })
              }
              className={selectClasses}
            >
              {STEAM_RATING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="metacritic-select"
              className="block text-sm font-semibold text-gray-100 mb-2"
            >
              Metacritic
            </label>
            <select
              id="metacritic-select"
              value={advanced.metacritic}
              onChange={(e) =>
                onAdvancedChange({ ...advanced, metacritic: e.target.value })
              }
              className={selectClasses}
            >
              {METACRITIC_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <label
              htmlFor="aaa-check"
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-gray-800/80 border border-gray-700/70 hover:bg-gray-800/90 hover:border-gray-600/80 cursor-pointer transition-all duration-200"
            >
              <input
                id="aaa-check"
                type="checkbox"
                checked={advanced.aaa}
                onChange={(e) =>
                  onAdvancedChange({ ...advanced, aaa: e.target.checked })
                }
                className="size-4 accent-blue-500 rounded cursor-pointer shrink-0"
              />
              <span className="text-sm font-semibold text-gray-100 select-none">
                Solo juegos AAA
              </span>
            </label>
            <p className="text-xs text-gray-400 mt-1.5 px-1">
              Precio original superior a $29
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
