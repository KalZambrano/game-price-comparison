import React, { useEffect, useState } from "react";
import {
  FaBell,
  FaChevronLeft,
  FaExclamationTriangle,
  FaTrash,
} from "react-icons/fa";
import { GameImage } from "@/components/GameImage";
import {
  clearSavedEmail,
  getSavedAlerts,
  getSavedEmail,
  removeSavedAlert,
  setSavedEmail as persistSavedEmail,
  type SavedAlert,
} from "@/services/alertsStorage";
import {
  ApiError,
  deletePriceAlert,
  getGamesByIds,
  requestAlertsManageEmail,
} from "@/services/cheapshark";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface LiveAlertInfo {
  title?: string;
  thumb?: string;
  steamAppID?: string | null;
  cheapest: number | null;
}

export default function AlertsPage() {
  const [ready, setReady] = useState(false);
  const [alerts, setAlerts] = useState<SavedAlert[]>([]);
  const [savedEmail, setSavedEmail] = useState("");
  const [liveData, setLiveData] = useState<Record<string, LiveAlertInfo>>({});
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [pricesError, setPricesError] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [manageEmail, setManageEmail] = useState("");
  const [manageStatus, setManageStatus] = useState<
    "idle" | "sending" | "success" | "error"
  >("idle");
  const [manageMsg, setManageMsg] = useState<string | null>(null);
  const [manageEmailError, setManageEmailError] = useState<string | null>(null);

  useEffect(() => {
    const storedAlerts = [...getSavedAlerts()].sort(
      (a, b) => b.createdAt - a.createdAt
    );
    const storedEmail = getSavedEmail();
    setAlerts(storedAlerts);
    setSavedEmail(storedEmail);
    setManageEmail(storedEmail);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || alerts.length === 0) return;

    const controller = new AbortController();
    setLoadingPrices(true);
    setPricesError(false);

    const ids = Array.from(new Set(alerts.map((a) => a.gameID)));

    getGamesByIds(ids, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;

        const nextLive: Record<string, LiveAlertInfo> = {};
        for (const id of ids) {
          const info = data[id];
          if (!info) continue;

          const numericPrices =
            info.deals
              ?.map((d) => parseFloat(d.price))
              .filter(Number.isFinite) ?? [];
          const cheapest =
            numericPrices.length > 0 ? Math.min(...numericPrices) : null;

          nextLive[id] = {
            title: info.info?.title,
            thumb: info.info?.thumb,
            steamAppID: info.info?.steamAppID,
            cheapest,
          };
        }

        setLiveData(nextLive);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        console.error("Error refreshing alert prices:", err);
        setPricesError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingPrices(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [ready]);

  const handleForgetEmail = () => {
    clearSavedEmail();
    setSavedEmail("");
    setManageEmail("");
  };

  const handleSendManageEmail = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = manageEmail.trim();
    if (!EMAIL_REGEX.test(trimmed)) {
      setManageEmailError("Introduce un email válido");
      return;
    }

    setManageEmailError(null);
    setManageStatus("sending");
    setManageMsg(null);

    try {
      const ok = await requestAlertsManageEmail(trimmed);
      if (ok) {
        if (!savedEmail) {
          persistSavedEmail(trimmed);
          setSavedEmail(trimmed);
        }
        setManageStatus("success");
        setManageMsg(
          "Te enviamos un email con el enlace para gestionar todas tus alertas en CheapShark."
        );
      } else {
        setManageStatus("error");
        setManageMsg(
          "No se pudo enviar el enlace de gestión. Revisa tu email e inténtalo de nuevo."
        );
      }
    } catch (err) {
      setManageStatus("error");
      if (err instanceof ApiError && err.status === 429) {
        setManageMsg(
          "Demasiadas peticiones seguidas. Espera unos segundos e inténtalo de nuevo."
        );
      } else {
        setManageMsg(
          "No se pudo enviar el enlace de gestión. Inténtalo de nuevo."
        );
      }
    }
  };

  const handleDeleteAlert = async (alert: SavedAlert) => {
    setDeletingId(alert.gameID);
    setDeleteError(null);

    try {
      const ok = await deletePriceAlert({
        email: alert.email,
        gameID: alert.gameID,
      });

      if (!ok) {
        setDeleteError("No se pudo eliminar la alerta. Inténtalo de nuevo.");
        return;
      }

      removeSavedAlert(alert.gameID);
      setAlerts((prev) => prev.filter((item) => item.gameID !== alert.gameID));
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setDeleteError(
          "Demasiadas peticiones seguidas. Espera unos segundos e inténtalo de nuevo."
        );
      } else {
        setDeleteError("No se pudo eliminar la alerta. Inténtalo de nuevo.");
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="px-4 py-8 md:py-12">
      <div className="mx-auto max-w-5xl">
        <a
          href="/"
          className="group mb-6 inline-flex items-center text-gray-300 transition-colors hover:text-blue-400 md:mb-8 focus:outline-none focus:ring-2 focus:ring-blue-500/70 rounded-lg"
        >
          <div className="flex items-center rounded-lg border border-gray-700/50 bg-gray-800/80 px-4 py-2.5 backdrop-blur-sm transition-all duration-300 hover:bg-gray-700/80 group-hover:border-blue-500/50">
            <FaChevronLeft className="mr-2 transition-transform group-hover:-translate-x-1" />
            <span>Volver al inicio</span>
          </div>
        </a>

        <header className="mb-8">
          <h1 className="flex items-center gap-3 text-2xl font-bold text-white md:text-3xl">
            <FaBell className="text-yellow-400" aria-hidden="true" />
            Mis Alertas
          </h1>
          {ready && (
            <p className="mt-2 text-gray-400">
              {alerts.length}{" "}
              {alerts.length === 1
                ? "alerta guardada en este navegador"
                : "alertas guardadas en este navegador"}
              {loadingPrices && " · actualizando precios…"}
            </p>
          )}
        </header>

        {/* Gestión de email y enlace de CheapShark */}
        <section className="mb-8 rounded-xl border border-gray-700/60 bg-gray-800/60 p-5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-semibold text-white">
              Gestionar alertas en CheapShark
            </h2>

            {ready && savedEmail && (
              <div className="flex items-center gap-3 text-xs">
                <span className="text-gray-300">
                  Email recordado:{" "}
                  <span className="font-medium text-blue-300">
                    {savedEmail}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleForgetEmail}
                  className="text-gray-400 hover:text-red-300 underline underline-offset-4 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                >
                  Olvidar email
                </button>
              </div>
            )}
          </div>

          <form
            noValidate
            onSubmit={handleSendManageEmail}
            className="flex flex-col sm:flex-row sm:items-start gap-3"
          >
            <div className="flex-1">
              <label htmlFor="manage-alerts-email" className="sr-only">
                Email para gestionar alertas
              </label>
              <input
                id="manage-alerts-email"
                type="email"
                autoComplete="email"
                value={manageEmail}
                onChange={(e) => {
                  setManageEmail(e.target.value);
                  if (manageEmailError) setManageEmailError(null);
                }}
                aria-invalid={Boolean(manageEmailError)}
                aria-describedby={
                  manageEmailError ? "manage-email-error" : undefined
                }
                placeholder="tu@email.com"
                className="w-full px-3.5 py-2.5 rounded-lg bg-gray-900/80 border border-gray-700 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {manageEmailError && (
                <p
                  id="manage-email-error"
                  role="alert"
                  className="mt-1 text-xs text-red-400"
                >
                  {manageEmailError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={manageStatus === "sending"}
              className="shrink-0 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-medium text-white transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              {manageStatus === "sending"
                ? "Enviando enlace…"
                : "Enviarme enlace para gestionar todas mis alertas"}
            </button>
          </form>

          {manageMsg && (
            <p
              role={manageStatus === "error" ? "alert" : "status"}
              className={`mt-3 text-xs rounded-lg px-3 py-2 border ${
                manageStatus === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/30 bg-red-500/10 text-red-300"
              }`}
            >
              {manageMsg}
            </p>
          )}

          <p className="mt-3 text-xs text-gray-400">
            CheapShark no permite listar las alertas de otros dispositivos por
            API; aquí ves las creadas en este navegador y con el enlace por
            correo puedes revisar o borrar todas tus alertas.
          </p>
        </section>

        {!ready ? (
          <div className="flex flex-col gap-3" role="status" aria-label="Cargando alertas">
            <span className="sr-only">Cargando alertas...</span>
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-gray-700/50 bg-gray-800/50"
              />
            ))}
          </div>
        ) : alerts.length === 0 ? (
          <div className="rounded-xl border border-gray-700/60 bg-gray-800/50 p-8 md:p-10 text-center">
            <FaBell
              className="mx-auto mb-4 text-4xl text-gray-600"
              aria-hidden="true"
            />
            <h2 className="mb-3 text-xl md:text-2xl font-bold text-white">
              No tienes alertas guardadas en este navegador
            </h2>
            <p className="mx-auto mb-8 max-w-xl text-sm text-gray-400">
              Entra a la página de cualquier juego y pulsa «Crear alerta» para
              recibir un aviso por correo cuando baje de tu precio objetivo.
            </p>
            <a
              href="/"
              className="inline-flex items-center rounded-lg bg-blue-600 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              Explorar ofertas
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            {pricesError && (
              <div
                role="status"
                className="flex items-center gap-3 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-4 text-sm text-yellow-200"
              >
                <FaExclamationTriangle className="shrink-0" aria-hidden="true" />
                <p>No se pudieron actualizar los precios actuales.</p>
              </div>
            )}

            {deleteError && (
              <div
                role="alert"
                className="flex items-center gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300"
              >
                <FaExclamationTriangle className="shrink-0" aria-hidden="true" />
                <p>{deleteError}</p>
              </div>
            )}

            <ul className="flex flex-col gap-4">
              {alerts.map((alert) => {
                const live = liveData[alert.gameID];
                const displayTitle =
                  alert.title || live?.title || `Juego #${alert.gameID}`;
                const displayThumb = alert.thumb || live?.thumb || "";
                const displaySteamId = alert.steamAppID ?? live?.steamAppID;
                const currentPrice = live?.cheapest ?? null;
                const targetReached =
                  currentPrice !== null && currentPrice <= alert.price;
                const isDeleting = deletingId === alert.gameID;

                return (
                  <li
                    key={alert.gameID}
                    className="group flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-gray-700/60 bg-gray-800/70 p-4 transition-colors hover:border-blue-500/40"
                  >
                    <a
                      href={`/game/?link=${alert.gameID}`}
                      className="sm:w-52 shrink-0 rounded-lg overflow-hidden block focus:outline-none focus:ring-2 focus:ring-blue-500"
                      tabIndex={-1}
                      aria-hidden="true"
                    >
                      <GameImage
                        thumb={displayThumb}
                        steamAppID={displaySteamId}
                        alt={displayTitle}
                      />
                    </a>

                    <div className="flex-1 min-w-0">
                      <a
                        href={`/game/?link=${alert.gameID}`}
                        className="text-lg font-bold text-white hover:text-blue-400 transition-colors line-clamp-2 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                      >
                        {displayTitle}
                      </a>

                      <p className="mt-1 text-xs text-gray-400 truncate">
                        Creada el{" "}
                        {new Date(alert.createdAt).toLocaleDateString("es-ES")}{" "}
                        · {alert.email}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2.5">
                        <span className="rounded-lg bg-blue-500/15 border border-blue-500/30 px-2.5 py-1 text-xs font-semibold text-blue-300">
                          Objetivo: ${alert.price.toFixed(2)}
                        </span>

                        {currentPrice !== null && (
                          <span className="rounded-lg bg-gray-900/70 border border-gray-700 px-2.5 py-1 text-xs font-semibold text-gray-200">
                            Actual: ${currentPrice.toFixed(2)}
                          </span>
                        )}

                        {targetReached && (
                          <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                            ¡Objetivo alcanzado!
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-stretch gap-2 shrink-0">
                      <a
                        href={`/game/?link=${alert.gameID}`}
                        className="flex-1 sm:flex-none text-center rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400"
                      >
                        Ver juego
                      </a>

                      <button
                        type="button"
                        onClick={() => handleDeleteAlert(alert)}
                        disabled={isDeleting}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-sm font-medium text-red-300 transition-colors focus:outline-none focus:ring-2 focus:ring-red-400"
                      >
                        <FaTrash className="text-xs" aria-hidden="true" />
                        <span>{isDeleting ? "Eliminando…" : "Eliminar"}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
