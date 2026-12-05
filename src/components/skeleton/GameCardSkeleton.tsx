interface GameCardSkeletonProps {
  variant?: "deal" | "detail";
}

export function GameCardSkeleton({ variant = "deal" }: GameCardSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col h-full bg-gray-800 rounded-xl overflow-hidden border border-gray-700/70 animate-pulse"
    >
      <div className="w-full aspect-[460/215] bg-gray-700/70" />

      {variant === "detail" ? (
        <div className="p-4 space-y-2.5">
          <div className="h-5 w-4/5 rounded bg-gray-700" />
          <div className="h-4 w-24 rounded bg-gray-700/60" />
        </div>
      ) : (
        <div className="p-4 flex flex-1 flex-col">
          <div className="min-h-[3.5rem] mb-2 space-y-2">
            <div className="h-5 w-11/12 rounded bg-gray-700" />
            <div className="h-5 w-2/3 rounded bg-gray-700/80" />
          </div>

          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <div className="h-7 w-20 rounded bg-gray-700" />
              <div className="h-3.5 w-12 rounded bg-gray-700/60 mt-1.5" />
            </div>

            <div className="flex items-center gap-1.5">
              <div className="size-8 rounded-lg bg-gray-700" />
              <div className="h-3.5 w-16 rounded bg-gray-700/60" />
            </div>
          </div>

          <div className="mt-auto h-10 w-full rounded-lg bg-gray-700/80" />
        </div>
      )}
    </div>
  );
}
