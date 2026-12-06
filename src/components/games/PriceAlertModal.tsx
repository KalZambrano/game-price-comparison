import { useEffect, useRef, useState } from "react";
import { FaBell, FaTimes } from "react-icons/fa";
import { PriceAlertForm } from "@/components/games/PriceAlertForm";

interface PriceAlertModalProps {
  gameID: string;
  title: string;
  thumb?: string;
  steamAppID?: string | null;
  currentPrice: number | null;
}

export function PriceAlertModal({
  gameID,
  title,
  thumb,
  steamAppID,
  currentPrice,
}: PriceAlertModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [savedAlert, setSavedAlert] = useState<{
    price: number;
    createdAt: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const open = () => {
    dialogRef.current?.showModal();
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => {
      const input = document.getElementById(
        "alert-email"
      ) as HTMLInputElement | null;
      if (input) {
        input.focus();
        if (input.value) {
          input.select();
        }
      }
    });
  };

  const close = () => {
    dialogRef.current?.close();
  };

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-controls="price-alert-dialog"
        onClick={open}
        title={savedAlert ? "Editar alerta de precio" : "Crear alerta de precio"}
        className="inline-flex items-center gap-2 shrink-0 rounded-lg border border-yellow-500/40 bg-yellow-500/10 px-3 py-2 text-sm font-medium text-yellow-300 hover:bg-yellow-500/20 transition-colors focus:outline-none focus:ring-2 focus:ring-yellow-400/70"
      >
        <FaBell aria-hidden="true" />
        <span>
          {savedAlert
            ? `Alerta: $${savedAlert.price.toFixed(2)}`
            : "Crear alerta"}
        </span>
      </button>

      <dialog
        id="price-alert-dialog"
        ref={dialogRef}
        aria-labelledby="price-alert-title"
        onClose={() => {
          document.body.style.overflow = "";
        }}
        className="m-auto w-[min(92vw,34rem)] max-h-[90vh] overflow-y-auto rounded-xl border border-gray-700 bg-gray-900 p-0 text-gray-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <h2
              id="price-alert-title"
              className="text-lg font-semibold text-white flex items-center gap-2"
            >
              <FaBell className="text-yellow-400" aria-hidden="true" />
              Alerta de precio
            </h2>

            <button
              type="button"
              onClick={close}
              aria-label="Cerrar"
              className="rounded-lg p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <FaTimes aria-hidden="true" />
            </button>
          </div>

          <PriceAlertForm
            gameID={gameID}
            title={title}
            thumb={thumb}
            steamAppID={steamAppID}
            currentPrice={currentPrice}
            onAlertSaved={setSavedAlert}
          />
        </div>
      </dialog>
    </>
  );
}
