import React, { useEffect, useState } from "react";
import {
  ApiError,
  deletePriceAlert,
  requestAlertsManageEmail,
  setPriceAlert,
} from "@/services/cheapshark";
import {
  clearSavedEmail,
  getSavedAlertForGame,
  getSavedEmail,
  removeSavedAlert,
  setSavedEmail,
  upsertSavedAlert,
  type SavedAlert,
} from "@/services/alertsStorage";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface PriceAlertFormProps {
  gameID: string;
  title: string;
  thumb?: string;
  steamAppID?: string | null;
  currentPrice: number | null;
  onAlertSaved?: (alert: { price: number; createdAt: number } | null) => void;
}

export function PriceAlertForm({
  gameID,
  title,
  thumb,
  steamAppID,
  currentPrice,
  onAlertSaved,
}: PriceAlertFormProps) {
  const [email, setEmail] = useState("");
  const [price, setPrice] = useState("");
  const [rememberEmail, setRememberEmail] = useState(true);
  const [hasSavedEmail, setHasSavedEmail] = useState(false);
  const [existingAlert, setExistingAlert] = useState<SavedAlert | null>(null);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);

  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">(
    "idle"
  );
  const [deleting, setDeleting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [manageStatus, setManageStatus] = useState<
    "idle" | "sending" | "success" | "error"
  >("idle");
  const [manageMsg, setManageMsg] = useState<string | null>(null);

  useEffect(() => {
    const savedEmail = getSavedEmail();
    if (savedEmail) {
      setEmail(savedEmail);
      setHasSavedEmail(true);
    } else {
      setHasSavedEmail(false);
    }

    const match = getSavedAlertForGame(gameID);
    setExistingAlert(match);
    if (match) {
      setPrice(match.price.toFixed(2));
      onAlertSaved?.({ price: match.price, createdAt: match.createdAt });
    } else {
      onAlertSaved?.(null);
    }
  }, [gameID]);

  useEffect(() => {
    if (currentPrice !== null && currentPrice > 0) {
      setPrice((prev) =>
        prev === "" ? Math.max(0.01, currentPrice * 0.8).toFixed(2) : prev
      );
    }
  }, [currentPrice]);

  const parsedPrice = Number(price);
  const showPriceWarning =
    currentPrice !== null &&
    price.trim() !== "" &&
    Number.isFinite(parsedPrice) &&
    parsedPrice > 0 &&
    parsedPrice >= currentPrice;

  const validateEmail = (value: string) => {
    const trimmed = value.trim();
    if (!EMAIL_REGEX.test(trimmed)) {
      setEmailError("Introduce un email válido");
      return null;
    }
    setEmailError(null);
    return trimmed;
  };

  const syncRememberedEmail = (validEmail: string) => {
    if (rememberEmail) {
      setSavedEmail(validEmail);
      setHasSavedEmail(true);
    } else {
      clearSavedEmail();
      setHasSavedEmail(false);
    }
  };

  const handleForgetEmail = () => {
    clearSavedEmail();
    setHasSavedEmail(false);
    setEmail("");
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setManageStatus("idle");
    setManageMsg(null);

    const validEmail = validateEmail(email);
    const numPrice = Number(price);
    const isPriceValid =
      price.trim() !== "" && Number.isFinite(numPrice) && numPrice > 0;

    if (!isPriceValid) {
      setPriceError("Introduce un precio mayor que 0");
    } else {
      setPriceError(null);
    }

    if (!validEmail || !isPriceValid) return;

    setStatus("sending");
    setFeedbackMsg(null);

    try {
      const ok = await setPriceAlert({
        email: validEmail,
        gameID,
        price: numPrice,
      });

      if (!ok) {
        setStatus("error");
        setFeedbackMsg(
          "No se pudo crear la alerta. Revisa el email e inténtalo de nuevo."
        );
        return;
      }

      const newAlert: SavedAlert = {
        gameID,
        title,
        thumb,
        steamAppID,
        price: numPrice,
        email: validEmail,
        createdAt: Date.now(),
      };

      syncRememberedEmail(validEmail);
      upsertSavedAlert(newAlert);

      setExistingAlert(newAlert);
      onAlertSaved?.({ price: newAlert.price, createdAt: newAlert.createdAt });
      setStatus("success");
      setFeedbackMsg(
        `¡Alerta creada! Recibirás un email cuando ${title} baje de $${numPrice.toFixed(2)}.`
      );
    } catch (err) {
      setStatus("error");
      if (err instanceof ApiError && err.status === 429) {
        setFeedbackMsg(
          "Demasiadas peticiones seguidas. Espera unos segundos e inténtalo de nuevo."
        );
      } else {
        setFeedbackMsg(
          "No se pudo crear la alerta. Revisa el email e inténtalo de nuevo."
        );
      }
    }
  };

  const handleManageAlerts = async () => {
    const validEmail = validateEmail(email);
    if (!validEmail) return;

    setManageStatus("sending");
    setManageMsg(null);

    try {
      const ok = await requestAlertsManageEmail(validEmail);
      if (ok) {
        syncRememberedEmail(validEmail);
        setManageStatus("success");
        setManageMsg(
          "Te enviamos un email con el enlace para gestionar tus alertas."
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

  const handleDeleteAlert = async () => {
    const targetEmail = existingAlert?.email || validateEmail(email);
    if (!targetEmail) return;

    setDeleting(true);
    setFeedbackMsg(null);
    setManageStatus("idle");
    setManageMsg(null);

    try {
      const ok = await deletePriceAlert({ email: targetEmail, gameID });
      if (!ok) {
        setStatus("error");
        setFeedbackMsg(
          "No se pudo eliminar la alerta. Inténtalo de nuevo."
        );
        return;
      }

      removeSavedAlert(gameID);
      setExistingAlert(null);
      onAlertSaved?.(null);
      setStatus("success");
      setFeedbackMsg("Alerta eliminada.");
    } catch (err) {
      setStatus("error");
      if (err instanceof ApiError && err.status === 429) {
        setFeedbackMsg(
          "Demasiadas peticiones seguidas. Espera unos segundos e inténtalo de nuevo."
        );
      } else {
        setFeedbackMsg(
          "No se pudo eliminar la alerta. Inténtalo de nuevo."
        );
      }
    } finally {
      setDeleting(false);
    }
  };

  const isBusy = status === "sending" || deleting;

  return (
    <div>
      <p className="text-sm text-gray-300 mb-3">
        Te avisaremos por email (vía CheapShark) cuando{" "}
        <span className="font-medium text-white">{title}</span> baje del precio
        que elijas.
        {currentPrice !== null && (
          <span className="block mt-1 text-gray-400">
            Precio actual más bajo:{" "}
            <span className="font-semibold text-emerald-400">
              ${currentPrice.toFixed(2)}
            </span>
          </span>
        )}
      </p>

      {existingAlert && (
        <p className="mb-3 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
          Ya creaste una alerta a ${existingAlert.price.toFixed(2)} el{" "}
          {new Date(existingAlert.createdAt).toLocaleDateString("es-ES")}.
        </p>
      )}

      <form noValidate onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="alert-email"
              className="block text-xs font-medium text-gray-300 mb-1"
            >
              Email
            </label>
            <input
              id="alert-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "alert-email-error" : undefined}
              placeholder="tu@email.com"
              className="w-full px-3 py-2 rounded-lg bg-gray-900/80 border border-gray-700 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {emailError && (
              <p
                id="alert-email-error"
                className="mt-1 text-xs text-red-400"
                role="alert"
              >
                {emailError}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="alert-price"
              className="block text-xs font-medium text-gray-300 mb-1"
            >
              Avisarme por debajo de ($)
            </label>
            <input
              id="alert-price"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                if (priceError) setPriceError(null);
              }}
              aria-invalid={Boolean(priceError)}
              aria-describedby={
                priceError
                  ? "alert-price-error"
                  : showPriceWarning
                    ? "alert-price-warning"
                    : undefined
              }
              placeholder="0.00"
              className="w-full px-3 py-2 rounded-lg bg-gray-900/80 border border-gray-700 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {priceError && (
              <p
                id="alert-price-error"
                className="mt-1 text-xs text-red-400"
                role="alert"
              >
                {priceError}
              </p>
            )}
            {!priceError && showPriceWarning && (
              <p
                id="alert-price-warning"
                className="mt-1 text-xs text-yellow-300"
              >
                El precio actual ya es igual o menor; la alerta podría dispararse
                enseguida.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="alert-remember-email"
            className="inline-flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none"
          >
            <input
              id="alert-remember-email"
              type="checkbox"
              checked={rememberEmail}
              onChange={(e) => setRememberEmail(e.target.checked)}
              className="size-3.5 accent-blue-500 rounded cursor-pointer"
            />
            <span>Recordar mi email en este navegador</span>
          </label>

          {hasSavedEmail && (
            <button
              type="button"
              onClick={handleForgetEmail}
              className="text-xs text-gray-400 hover:text-red-300 underline underline-offset-4 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
            >
              Olvidar email
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed px-4 py-2 text-sm font-medium text-white transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            {status === "sending"
              ? existingAlert
                ? "Actualizando…"
                : "Creando…"
              : existingAlert
                ? "Actualizar alerta"
                : "Crear alerta"}
          </button>

          {existingAlert && (
            <button
              type="button"
              onClick={handleDeleteAlert}
              disabled={isBusy}
              className="inline-flex items-center justify-center rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-red-400"
            >
              {deleting ? "Eliminando…" : "Eliminar alerta"}
            </button>
          )}

          <button
            type="button"
            onClick={handleManageAlerts}
            disabled={manageStatus === "sending" || isBusy}
            title="CheapShark te enviará un correo con un enlace privado para ver o borrar todas tus alertas"
            className="text-xs text-blue-400 hover:text-blue-300 underline underline-offset-4 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
          >
            {manageStatus === "sending"
              ? "Enviando enlace…"
              : "Enviarme enlace por email para gestionar alertas"}
          </button>
        </div>

        {feedbackMsg && (
          <p
            role={status === "error" ? "alert" : "status"}
            className={`text-xs rounded-lg px-3 py-2 border ${
              status === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {feedbackMsg}
          </p>
        )}

        {manageMsg && (
          <p
            role={manageStatus === "error" ? "alert" : "status"}
            className={`text-xs rounded-lg px-3 py-2 border ${
              manageStatus === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-red-500/30 bg-red-500/10 text-red-300"
            }`}
          >
            {manageMsg}
          </p>
        )}
      </form>

      <p className="text-xs text-gray-500 mt-3">
        Tu email se envía a CheapShark solo para gestionar la alerta. Si marcas
        «Recordar mi email», se guardará localmente en este navegador.
      </p>
    </div>
  );
}
