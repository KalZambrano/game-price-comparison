import type { Deal } from "../services/cheapshark";
import { GameImage } from "./GameImage";

interface GameCardProps {
  deal: Deal;
  storeName?: string;
  storeIcon?: string;
  extraStores?: number;
}

export const GameCard: React.FC<GameCardProps> = ({
  deal,
  storeName,
  storeIcon,
  extraStores = 0,
}) => {
  const salePriceNum = parseFloat(deal.salePrice);
  const isFree = salePriceNum === 0;
  const savingsPercent = Math.round(parseFloat(deal.savings));
  const isOnSale = deal.isOnSale === "1";

  return (
    <div className="relative group flex flex-col h-full bg-gray-800 rounded-xl overflow-hidden hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 border border-gray-700 hover:border-blue-500/50">
      <div className="relative">
        <GameImage
          thumb={deal.thumb}
          steamAppID={deal.steamAppID}
          alt={deal.title}
        />

        {isFree ? (
          <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-emerald-500 to-green-600 text-white px-3 py-1 rounded-full font-bold text-xs tracking-wide shadow-lg">
            GRATIS
          </div>
        ) : (
          isOnSale &&
          savingsPercent > 0 && (
            <div className="absolute top-3 right-3 z-10 bg-gradient-to-r from-red-500 to-pink-600 text-white px-3 py-1 rounded-full font-bold text-sm shadow-lg">
              -{savingsPercent}% OFF
            </div>
          )
        )}
      </div>

      <div className="p-4 flex flex-1 flex-col">
        <div>
          <h3 className="min-h-[3.5rem] font-bold text-lg mb-2 leading-snug">
            <a
              href={`/game/?link=${deal.gameID}`}
              className="line-clamp-2 rounded text-white transition-colors duration-200 hover:text-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500 after:absolute after:inset-0"
              title={`Ver información de ${deal.title}`}
              aria-label={`Ver información y precios de ${deal.title}`}
            >
              {deal.title}
            </a>
          </h3>

          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex flex-col shrink-0">
              <span className="text-2xl font-bold bg-gradient-to-r from-green-400 to-emerald-500 bg-clip-text text-transparent">
                {isFree ? "Gratis" : `$${deal.salePrice}`}
              </span>
              {isOnSale && (
                <span className="text-sm text-gray-400 line-through">
                  ${deal.normalPrice}
                </span>
              )}
            </div>

            <div className="flex flex-col items-end gap-1 min-w-0">
              {(storeIcon || storeName) && (
                <div className="flex items-center gap-1.5 min-w-0 max-w-full">
                  {storeIcon && (
                    <div
                      title={storeName}
                      className="bg-gray-700 p-1 rounded-lg border border-gray-600 shrink-0"
                    >
                      <img
                        src={`https://www.cheapshark.com/${storeIcon}`}
                        alt={`${storeName} logo`}
                        className="size-6 object-contain"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.style.display = "none";
                        }}
                      />
                    </div>
                  )}
                  {storeName && (
                    <span className="text-xs text-gray-400 truncate">
                      {storeName}
                    </span>
                  )}
                </div>
              )}

              {extraStores > 0 && (
                <span
                  className="bg-blue-500/15 text-blue-300 rounded-full px-2 py-0.5 text-xs font-medium shrink-0"
                  title={`Mejor precio entre ${extraStores + 1} tiendas`}
                >
                  +{extraStores} {extraStores === 1 ? "tienda" : "tiendas"}
                </span>
              )}
            </div>
          </div>
        </div>

        <a
          href={`https://www.cheapshark.com/redirect?dealID=${deal.dealID}`}
          target="_blank"
          rel="noopener noreferrer"
          className="relative z-10 mt-auto block w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white text-center py-2.5 rounded-lg hover:from-blue-500 hover:to-blue-600 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-gray-800 font-medium"
          aria-label={`Comprar ${deal.title} en ${storeName || "CheapShark"} por ${isFree ? "Gratis" : `$${deal.salePrice}`}`}
        >
          Ver oferta
          <span className="ml-2" aria-hidden="true">
            →
          </span>
        </a>
      </div>
    </div>
  );
};
