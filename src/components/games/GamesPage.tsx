import { useState, useEffect } from "react";
import {
  getDealLookup,
  getGameInfo,
  getStores,
  getStoreName,
  getStoreIcon,
} from "@/services/cheapshark";
import type { DealLookup, GameInfo, Store } from "@/services/cheapshark";
import { TbRosetteDiscount, TbRosetteDiscountOff } from "react-icons/tb";
import { FaChevronLeft, FaSteam } from "react-icons/fa";
import { SiMetacritic } from "react-icons/si";
import { GameImage } from "@/components/GameImage";
import { PriceAlertModal } from "@/components/games/PriceAlertModal";

export default function GamesPage() {
  const [id, setId] = useState<string | null>(null);
  const [gameInfo, setGameInfo] = useState<GameInfo | null>(null);
  const [ratings, setRatings] = useState<DealLookup["gameInfo"] | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const link = urlParams.get("link")?.trim();
    if (!link) {
      setError(true);
      setLoading(false);
      return;
    }
    setId(link);
  }, []);

  useEffect(() => {
    if (!id) return;

    let mounted = true;
    setLoading(true);
    setError(false);

    (async () => {
      try {
        const [gi, st] = await Promise.all([getGameInfo(id), getStores()]);
        if (!mounted) return;
        setGameInfo(gi);
        setStores(st);
      } catch (e) {
        console.error("Error loading game info:", e);
        if (!mounted) return;
        setError(true);
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [id]);

  useEffect(() => {
    setRatings(null);
    const dealID = gameInfo?.deals?.[0]?.dealID;
    if (!dealID) return;

    const controller = new AbortController();

    getDealLookup(dealID, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setRatings(res.gameInfo);
        }
      })
      .catch((e) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        console.error("Error loading deal ratings:", e);
      });

    return () => {
      controller.abort();
    };
  }, [gameInfo]);

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleDateString("es-ES", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  if (loading) {
    return (
      <article className="min-h-[60vh] grid place-content-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-gray-700 border-t-blue-500"></div>
          <p className="text-gray-400">Cargando información del juego...</p>
        </div>
      </article>
    );
  }

  const dealsWithDiscount =
    gameInfo?.deals.filter((deal) => parseFloat(deal.savings) > 0) || [];
  const dealsWithoutDiscount =
    gameInfo?.deals.filter((deal) => parseFloat(deal.savings) === 0) || [];

  const steamPercent = parseInt(ratings?.steamRatingPercent || "0", 10);
  const steamCount = parseInt(ratings?.steamRatingCount || "0", 10);
  const hasSteamRating = steamPercent > 0 && Boolean(ratings?.steamRatingText);
  const steamColorClass =
    steamPercent >= 80
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
      : steamPercent >= 50
        ? "bg-yellow-500/15 text-yellow-300 border-yellow-500/30 hover:bg-yellow-500/25"
        : "bg-red-500/15 text-red-300 border-red-500/30 hover:bg-red-500/25";

  const metacriticScore = parseInt(ratings?.metacriticScore || "0", 10);
  const hasMetacritic = metacriticScore > 0;
  const metacriticColorClass =
    metacriticScore >= 75
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
      : metacriticScore >= 50
        ? "bg-yellow-500/15 text-yellow-300 border-yellow-500/30 hover:bg-yellow-500/25"
        : "bg-red-500/15 text-red-300 border-red-500/30 hover:bg-red-500/25";

  const hasReleaseDate = Boolean(ratings?.releaseDate && ratings.releaseDate > 0);
  const steamAppID =
    gameInfo?.info.steamAppID && gameInfo.info.steamAppID !== "0"
      ? gameInfo.info.steamAppID
      : null;

  const numericPrices =
    gameInfo?.deals
      .map((deal) => parseFloat(deal.price))
      .filter(Number.isFinite) ?? [];
  const currentCheapest =
    numericPrices.length > 0 ? Math.min(...numericPrices) : null;

  return (
    <>
      {error || !gameInfo ? (
        <div className="container mx-auto px-4 py-20 text-center">
          <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-8 max-w-2xl mx-auto">
            <h1 className="text-3xl font-bold text-white mb-4">
              Juego no encontrado
            </h1>
            <p className="text-gray-300 mb-8">
              No pudimos encontrar información sobre este juego. El enlace puede
              ser incorrecto o el juego puede no estar disponible actualmente.
            </p>
            <a
              href="/"
              className="inline-flex items-center px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              <FaChevronLeft className="mr-2" />
              Volver al inicio
            </a>
          </div>
        </div>
      ) : (
        <div className="py-8 md:py-12 px-4">
          <div className="max-w-7xl mx-auto">
            <a
              href="/"
              className="inline-flex items-center text-gray-300 hover:text-blue-400 transition-colors group mb-6 md:mb-8"
            >
              <div className="bg-gray-800/80 hover:bg-gray-700/80 backdrop-blur-sm border border-gray-700/50 rounded-lg px-4 py-2.5 flex items-center group-hover:border-blue-500/50 transition-all duration-300">
                <FaChevronLeft className="mr-2 group-hover:-translate-x-1 transition-transform" />
                <span>Volver al inicio</span>
              </div>
            </a>
            {/* <!-- Hero Section --> */}
            <section className="mb-12 mx-auto w-full max-w-7xl px-4">
              <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-xl p-6 shadow-lg">
                <div className="flex flex-col lg:flex-row gap-8 items-center">
                  <GameImage
                    thumb={gameInfo.info.thumb}
                    steamAppID={gameInfo.info.steamAppID}
                    alt={gameInfo.info.title}
                    className="max-w-md rounded-xl shadow-2xl group"
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                      <h1 className="text-3xl lg:text-4xl font-bold text-white min-w-0">
                        {gameInfo.info.title}
                      </h1>
                      {id && (
                        <PriceAlertModal
                          gameID={id}
                          title={gameInfo.info.title}
                          thumb={gameInfo.info.thumb}
                          steamAppID={gameInfo.info.steamAppID}
                          currentPrice={currentCheapest}
                        />
                      )}
                    </div>
                    {(hasSteamRating || hasMetacritic || hasReleaseDate) && (
                      <div className="flex flex-wrap items-center gap-3 mb-4">
                        {hasSteamRating &&
                          (steamAppID ? (
                            <a
                              href={`https://store.steampowered.com/app/${steamAppID}/`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Ver en Steam"
                              className={`inline-flex items-center gap-2 border rounded-lg px-3 py-1.5 text-sm transition-colors ${steamColorClass}`}
                            >
                              <FaSteam className="text-base shrink-0" aria-hidden="true" />
                              <span className="font-bold">{steamPercent}%</span>
                              <span>{ratings?.steamRatingText}</span>
                              {steamCount > 0 && (
                                <span className="text-gray-400">
                                  ({steamCount.toLocaleString("es-ES")} reseñas)
                                </span>
                              )}
                            </a>
                          ) : (
                            <div
                              className={`inline-flex items-center gap-2 border rounded-lg px-3 py-1.5 text-sm ${steamColorClass}`}
                            >
                              <FaSteam className="text-base shrink-0" aria-hidden="true" />
                              <span className="font-bold">{steamPercent}%</span>
                              <span>{ratings?.steamRatingText}</span>
                              {steamCount > 0 && (
                                <span className="text-gray-400">
                                  ({steamCount.toLocaleString("es-ES")} reseñas)
                                </span>
                              )}
                            </div>
                          ))}

                        {hasMetacritic &&
                          (ratings?.metacriticLink ? (
                            <a
                              href={`https://www.metacritic.com${ratings.metacriticLink}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Ver en Metacritic"
                              className={`inline-flex items-center gap-2 border rounded-lg px-3 py-1.5 text-sm transition-colors ${metacriticColorClass}`}
                            >
                              <SiMetacritic className="text-base shrink-0" aria-hidden="true" />
                              <span>Metacritic</span>
                              <span className="font-bold">{metacriticScore}</span>
                            </a>
                          ) : (
                            <div
                              className={`inline-flex items-center gap-2 border rounded-lg px-3 py-1.5 text-sm ${metacriticColorClass}`}
                            >
                              <SiMetacritic className="text-base shrink-0" aria-hidden="true" />
                              <span>Metacritic</span>
                              <span className="font-bold">{metacriticScore}</span>
                            </div>
                          ))}

                        {hasReleaseDate && ratings && (
                          <span className="text-sm text-gray-400">
                            Lanzamiento: {formatDate(ratings.releaseDate)}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="bg-gray-800/70 p-4 rounded-lg border border-gray-700/50">
                      <h2 className="text-xl font-semibold text-gray-300 mb-3 flex items-center gap-2">
                        💰 Precio Histórico Más Bajo
                      </h2>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                        <span className="text-4xl font-bold bg-gradient-to-r from-emerald-500 to-teal-400 bg-clip-text text-transparent">
                          ${gameInfo.cheapestPriceEver.price}
                        </span>
                        <span className="text-gray-400">
                          Registrado el{" "}
                          {formatDate(gameInfo.cheapestPriceEver.date)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* <!-- Stats Section --> */}
            <section className="container mx-auto px-4 pb-12 max-w-7xl">
              <h2 className="text-2xl md:text-3xl font-bold text-white mb-6 flex items-center gap-2">
                <TbRosetteDiscount className="text-yellow-400" /> Descuentos
                Disponibles
              </h2>

              {dealsWithDiscount.length === 0 ? (
                <div className="bg-gray-800/50 border border-gray-700/50 rounded-xl p-8 text-center">
                  <p className="text-gray-300 text-lg">
                    No hay ofertas con descuento disponibles en este momento.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 auto-rows-fr">
                  {dealsWithDiscount
                    .slice()
                    .sort((a, b) => parseFloat(a.price) - parseFloat(b.price))
                    .map((deal) => {
                      const savings = parseFloat(deal.savings);
                      const storeName = getStoreName(stores, deal.storeID);
                      const storeImage = getStoreIcon(stores, deal.storeID);

                      return (
                        <div
                          key={deal.dealID}
                          className="group h-full flex flex-col bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5 hover:border-blue-500/40 hover:bg-gray-800/70 hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-300"
                        >
                          {/* Cabecera: tienda */}
                          <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-gray-700/50">
                            {storeImage && (
                              <img
                                src={`https://www.cheapshark.com/${storeImage}`}
                                alt={storeName}
                                title={storeName}
                                className="w-9 h-9 shrink-0 rounded-full bg-gray-700 p-1.5 object-contain"
                                onError={(e) => {
                                  const target = e.target as HTMLImageElement;
                                  target.style.display = "none";
                                }}
                              />
                            )}
                            <span
                              title={storeName}
                              className="font-semibold text-gray-200 text-sm truncate"
                            >
                              {storeName}
                            </span>
                          </div>

                          {/* Precio + descuento */}
                          <div className="flex items-center gap-3">
                            <span className="text-3xl font-bold bg-gradient-to-r from-emerald-500 to-teal-400 bg-clip-text text-transparent leading-none">
                              ${deal.price}
                            </span>
                            <span className="shrink-0 bg-gradient-to-r from-red-500 to-pink-500 text-white px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap">
                              -{Math.round(savings)}%
                            </span>
                          </div>

                          <div className="flex items-center gap-2 mt-2 text-sm">
                            <span className="text-gray-500 line-through">
                              ${deal.retailPrice}
                            </span>
                            <span className="text-gray-600">•</span>
                            <span className="text-gray-400">
                              Ahorras{" "}
                              <span className="font-semibold text-green-400">
                                $
                                {(
                                  parseFloat(deal.retailPrice) -
                                  parseFloat(deal.price)
                                ).toFixed(2)}
                              </span>
                            </span>
                          </div>

                          <a
                            href={`https://www.cheapshark.com/redirect?dealID=${deal.dealID}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Comprar ${gameInfo.info.title} en ${storeName} por $${deal.price}`}
                            className="mt-6 w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white text-center py-3 rounded-lg transition-all duration-300 font-medium focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-gray-900"
                          >
                            Comprar Ahora
                          </a>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
            <section className="mb-12 mx-auto max-w-7xl px-4">
              {dealsWithoutDiscount.length > 0 && (
                <h2 className="text-2xl md:text-3xl font-bold text-white mb-6 flex items-center gap-2">
                  <TbRosetteDiscountOff className="text-gray-400" /> Tiendas a
                  Precio Regular
                </h2>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 auto-rows-fr">
                {dealsWithoutDiscount.map((deal) => {
                  const storeName = getStoreName(stores, deal.storeID);
                  const storeImage = getStoreIcon(stores, deal.storeID);

                  return (
                    <article
                      key={deal.dealID}
                      aria-label={`Ver ${gameInfo.info.title} en ${storeName} por $${deal.price}`}
                      className="group h-full flex flex-col bg-gray-800/50 backdrop-blur-sm border border-gray-700/50 rounded-xl p-5 hover:border-gray-500/70 hover:bg-gray-800/70 hover:shadow-lg transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-blue-400"
                    >
                      <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-gray-700/50">
                        {storeImage && (
                          <img
                            src={`https://www.cheapshark.com/${storeImage}`}
                            alt={storeName}
                            title={storeName}
                            className="w-9 h-9 shrink-0 rounded-full bg-gray-700 p-1.5 object-contain"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = "none";
                            }}
                          />
                        )}
                        <span
                          title={storeName}
                          className="font-semibold text-gray-200 text-sm truncate"
                        >
                          {storeName}
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-3xl font-bold text-gray-200 leading-none">
                          ${deal.price}
                        </span>
                        <span className="shrink-0 bg-gray-700/70 text-gray-300 px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap">
                          Precio regular
                        </span>
                      </div>

                      <a
                        href={`https://www.cheapshark.com/redirect?dealID=${deal.dealID}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-6 w-full text-center py-3 rounded-lg border border-gray-600/70 text-gray-300 group-hover:border-blue-500/50 group-hover:text-blue-400 transition-all duration-300 font-medium"
                      >
                        Ver en tienda
                      </a>
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
