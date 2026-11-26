import { useEffect, useState } from "react";
import { getHiResThumb } from "@/services/cheapshark";

const PLACEHOLDER_SRC = "/placeholder-game.svg";

interface GameImageProps {
  thumb: string;
  steamAppID?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
}

export function GameImage({
  thumb,
  steamAppID,
  alt,
  className = "",
  imgClassName = "",
}: GameImageProps) {
  const [src, setSrc] = useState(
    () => getHiResThumb(thumb, steamAppID) || PLACEHOLDER_SRC
  );

  useEffect(() => {
    setSrc(getHiResThumb(thumb, steamAppID) || PLACEHOLDER_SRC);
  }, [thumb, steamAppID]);

  const handleError = () => {
    if (src === PLACEHOLDER_SRC) return;
    if (thumb && src !== thumb) {
      setSrc(thumb);
    } else {
      setSrc(PLACEHOLDER_SRC);
    }
  };

  return (
    <div
      className={`relative w-full aspect-[460/215] overflow-hidden bg-gray-900 ${className}`}
    >
      <img
        aria-hidden="true"
        alt=""
        src={src}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover scale-110 blur-xl opacity-40 pointer-events-none"
      />
      <img
        src={src}
        alt={alt}
        width={460}
        height={215}
        loading="lazy"
        decoding="async"
        onError={handleError}
        className={`relative h-full w-full object-contain transition-transform duration-500 group-hover:scale-105 ${imgClassName}`}
      />
    </div>
  );
}
