export const EMAIL_STORAGE_KEY = 'gp:alert-email';
export const ALERTS_STORAGE_KEY = 'gp:alerts';

export interface SavedAlert {
  gameID: string;
  title?: string;
  thumb?: string;
  steamAppID?: string | null;
  price: number;
  email: string;
  createdAt: number;
}

export function getSavedEmail(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(EMAIL_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setSavedEmail(email: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EMAIL_STORAGE_KEY, email);
  } catch {
    // Ignorar errores de cuota o restricciones de almacenamiento
  }
}

export function clearSavedEmail(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(EMAIL_STORAGE_KEY);
  } catch {
    // Ignorar errores de acceso a localStorage
  }
}

export function getSavedAlerts(): SavedAlert[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ALERTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedAlert[]) : [];
  } catch {
    return [];
  }
}

export function getSavedAlertForGame(gameID: string): SavedAlert | null {
  return getSavedAlerts().find((a) => a.gameID === gameID) ?? null;
}

export function upsertSavedAlert(alert: SavedAlert): void {
  if (typeof window === 'undefined') return;
  try {
    const others = getSavedAlerts().filter((a) => a.gameID !== alert.gameID);
    window.localStorage.setItem(
      ALERTS_STORAGE_KEY,
      JSON.stringify([...others, alert])
    );
  } catch {
    // Ignorar errores de cuota o restricciones de almacenamiento
  }
}

export function removeSavedAlert(gameID: string): void {
  if (typeof window === 'undefined') return;
  try {
    const remaining = getSavedAlerts().filter((a) => a.gameID !== gameID);
    window.localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(remaining));
  } catch {
    // Ignorar errores de acceso a localStorage
  }
}
