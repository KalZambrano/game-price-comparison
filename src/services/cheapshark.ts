// API Service para CheapShark
const BASE_URL = 'https://www.cheapshark.com/api/1.0';
const STORES_CACHE_KEY = 'cs:stores:v1';
const STORES_TTL_MS = 6 * 60 * 60 * 1000;

export class ApiError extends Error {
  status: number;

  constructor(status: number, message?: string) {
    super(message ?? `CheapShark API error (${status})`);
    this.name = 'ApiError';
    this.status = status;
  }
}

function waitWithSignal(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

// El navegador envía su propio User-Agent; si se llama desde servidor/SSR/proxy
// en el futuro, es obligatorio enviar un User-Agent descriptivo o la API rechaza la petición.
async function fetchJson<T>(
  url: string,
  opts: { signal?: AbortSignal; retries?: number } = {}
): Promise<{ data: T; headers: Headers }> {
  const { signal, retries = 2 } = opts;

  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { signal });

    if (response.status === 429 && attempt < retries) {
      const retryAfter = response.headers.get('Retry-After');
      const retrySeconds = retryAfter ? Number(retryAfter) : NaN;
      const delayMs = Number.isFinite(retrySeconds) && retrySeconds > 0
        ? retrySeconds * 1000
        : 500 * 2 ** attempt;
      await waitWithSignal(delayMs, signal);
      continue;
    }

    if (!response.ok) {
      throw new ApiError(response.status);
    }

    const data = (await response.json()) as T;
    return { data, headers: response.headers };
  }
}

export interface Deal {
  internalName: string;
  title: string;
  metacriticLink: string;
  dealID: string;
  storeID: string;
  gameID: string;
  salePrice: string;
  normalPrice: string;
  isOnSale: string;
  savings: string;
  metacriticScore: string;
  steamRatingText: string;
  steamRatingPercent: string;
  steamRatingCount: string;
  steamAppID: string;
  releaseDate: number;
  lastChange: number;
  dealRating: string;
  thumb: string;
}

export interface Store {
  storeID: string;
  storeName: string;
  isActive: number;
  images: {
    banner: string;
    logo: string;
    icon: string;
  };
}

export interface GameDetails {
  gameID: string;
  steamAppID: string;
  cheapest: string;
  cheapestDealID: string;
  external: string;
  internalName: string;
  thumb: string;
}

export interface GameInfo {
  info: {
    title: string;
    steamAppID: string;
    thumb: string;
  };
  deals: Array<{
    storeID: string;
    dealID: string;
    price: string;
    retailPrice: string;
    savings: string;
  }>;
  cheapestPriceEver: {
    price: string;
    date: number;
  };
}

export interface GameLookup {
  gameID: string;
  steamAppID: string;
  cheapest: string;
  cheapestDealID: string;
  external: string;
  internalName: string;
  thumb: string;
}

export interface DealLookup {
  gameInfo: {
    gameID: string;
    name: string;
    steamAppID: string | null;
    steamRatingText: string | null;
    steamRatingPercent: string;
    steamRatingCount: string;
    metacriticScore: string;
    metacriticLink: string | null;
    releaseDate: number;
    publisher: string;
  };
}

export interface DealsParams {
  storeID?: string;
  pageNumber?: number;
  pageSize?: number;
  sortBy?: 'Deal Rating' | 'Title' | 'Savings' | 'Price' | 'Metacritic' | 'Reviews' | 'Release' | 'Store' | 'recent';
  desc?: boolean;
  lowerPrice?: number;
  upperPrice?: number;
  metacritic?: number;
  steamRating?: number;
  onSale?: boolean;
}

export interface GroupedDeal {
  best: Deal;
  offers: number;
  storeIDs: string[];
}

let storesPromise: Promise<Store[]> | null = null;

// Obtener todas las tiendas con caché en memoria + sessionStorage (TTL 6 h)
export async function getStores(): Promise<Store[]> {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(STORES_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { ts?: number; data?: Store[] };
        if (
          typeof parsed.ts === 'number' &&
          Array.isArray(parsed.data) &&
          Date.now() - parsed.ts < STORES_TTL_MS
        ) {
          return parsed.data;
        }
      }
    } catch {
      // Ignorar errores de acceso o parseo de sessionStorage
    }
  }

  if (!storesPromise) {
    storesPromise = fetchJson<Store[]>(`${BASE_URL}/stores`)
      .then(({ data }) => {
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem(
              STORES_CACHE_KEY,
              JSON.stringify({ ts: Date.now(), data })
            );
          } catch {
            // Ignorar cuota o restricciones de almacenamiento
          }
        }
        return data;
      })
      .catch((error) => {
        storesPromise = null;
        throw error;
      });
  }

  return storesPromise;
}

const isValidTitle = (t: string) => /[a-z0-9]/i.test(t) && t.trim().length > 1;

// Obtener una página de ofertas junto con el total de páginas
export async function getDealsPage(
  params?: DealsParams,
  signal?: AbortSignal
): Promise<{ deals: Deal[]; totalPages: number }> {
  const searchParams = new URLSearchParams();

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(
          key,
          typeof value === 'boolean' ? (value ? '1' : '0') : value.toString()
        );
      }
    });
  }

  const { data, headers } = await fetchJson<Deal[]>(
    `${BASE_URL}/deals?${searchParams}`,
    { signal }
  );

  const totalPages = parseInt(headers.get('X-Total-Page-Count') ?? '', 10);
  const deals = data.filter((deal) => isValidTitle(deal.title));

  return { deals, totalPages };
}

// Obtener ofertas con filtros opcionales
export async function getDeals(params?: DealsParams): Promise<Deal[]> {
  const { deals } = await getDealsPage(params);
  return deals;
}

// Buscar juegos por título
export async function searchGames(
  title: string,
  opts?: { limit?: number; signal?: AbortSignal }
): Promise<GameLookup[]> {
  const searchParams = new URLSearchParams({ title });
  if (opts?.limit !== undefined) {
    searchParams.append('limit', opts.limit.toString());
  }

  const { data } = await fetchJson<GameLookup[]>(
    `${BASE_URL}/games?${searchParams}`,
    { signal: opts?.signal }
  );
  return data;
}

// Obtener información detallada de un juego
export async function getGameInfo(
  gameID: string,
  signal?: AbortSignal
): Promise<GameInfo> {
  const { data } = await fetchJson<GameInfo>(
    `${BASE_URL}/games?id=${encodeURIComponent(gameID)}`,
    { signal }
  );
  return data;
}

// Obtener reseñas y metadatos de una oferta; el dealID devuelto por /games?id=
// ya viene URL-encoded, por eso no se vuelve a aplicar encodeURIComponent.
export async function getDealLookup(
  dealID: string,
  signal?: AbortSignal
): Promise<DealLookup> {
  const { data } = await fetchJson<DealLookup>(
    `${BASE_URL}/deals?id=${dealID}`,
    { signal }
  );
  return data;
}

// Reconstruye URLs de portada de mayor resolución cuando la tienda ofrece una variante conocida
export function getHiResThumb(thumb: string, steamAppID?: string | null): string {
  if (!thumb) {
    if (steamAppID && /^\d+$/.test(steamAppID) && steamAppID !== '0') {
      return `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamAppID}/header.jpg`;
    }
    return '';
  }

  const isSteamUrl = /steamstatic\.com|steampowered\.com/i.test(thumb);
  const steamPathMatch = thumb.match(/\/steam\/(apps|subs)\/(\d+)\//i);
  if (isSteamUrl && steamPathMatch) {
    const [, type, id] = steamPathMatch;
    return `https://shared.fastly.steamstatic.com/store_item_assets/steam/${type.toLowerCase()}/${id}/header.jpg`;
  }

  try {
    const parsed = new URL(thumb);
    if (
      parsed.hostname.toLowerCase() === 'images.gog-statics.com' &&
      /_product_tile_\d+h?\.(webp|jpg|png)$/i.test(parsed.pathname)
    ) {
      parsed.pathname = parsed.pathname.replace(
        /_product_tile_\d+h?\.(webp|jpg|png)$/i,
        '_product_tile_398.webp'
      );
      return parsed.toString();
    }
  } catch {
    // Si la URL no es válida, se evalúa el fallback por steamAppID
  }

  if (!isSteamUrl && steamAppID && /^\d+$/.test(steamAppID) && steamAppID !== '0') {
    return `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamAppID}/header.jpg`;
  }

  return thumb;
}

// Agrupa ofertas repetidas de un mismo juego conservando el orden de primera aparición
export function groupDealsByGame(deals: Deal[]): GroupedDeal[] {
  const groups = new Map<string, { best: Deal; storeIDs: string[] }>();

  for (const deal of deals) {
    const existing = groups.get(deal.gameID);
    if (!existing) {
      groups.set(deal.gameID, { best: deal, storeIDs: [deal.storeID] });
      continue;
    }

    if (!existing.storeIDs.includes(deal.storeID)) {
      existing.storeIDs.push(deal.storeID);
    }

    if (parseFloat(deal.salePrice) < parseFloat(existing.best.salePrice)) {
      existing.best = deal;
    }
  }

  return Array.from(groups.values()).map(({ best, storeIDs }) => ({
    best,
    offers: storeIDs.length,
    storeIDs,
  }));
}

export const getStoreName = (stores: Store[], storeID: string) => {
  const store = stores.find((s) => s.storeID === storeID);
  return store?.storeName || 'Unknown Store';
};

export const getStoreIcon = (stores: Store[], storeID: string) => {
  const store = stores.find((s) => s.storeID === storeID);
  return store?.images?.logo || '';
};

export const getStoreBanner = (stores: Store[], storeID: string) => {
  const store = stores.find((s) => s.storeID === storeID);
  return store?.images?.banner || '';
};
