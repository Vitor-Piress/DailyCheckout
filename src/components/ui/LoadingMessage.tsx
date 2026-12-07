import { Loader2 } from "lucide-react";
import type { CSSProperties } from "react";
import { useSmoothProgress } from "../../lib/useSimulatedProgress";
import { useMotionPreference } from "../../ui/motion";
import { ProgressBar } from "./ProgressBar";

export type LoadingMessageVariant =
  | "default"
  | "cards"
  | "list"
  | "metrics"
  | "compact";

function shimmerStyle(index: number): CSSProperties | undefined {
  return index > 0 ? { animationDelay: `${index * 120}ms` } : undefined;
}

function LoadingSkeletons({ variant }: { variant: LoadingMessageVariant }) {
  if (variant === "default") {
    return null;
  }

  if (variant === "compact") {
    return (
      <div aria-hidden="true" className="grid min-w-0 gap-2 pt-1">
        {[0, 1].map((item) => {
          const delay = shimmerStyle(item);
          return (
            <div
              className="grid gap-1.5 rounded-xl border border-[#dce5dd] bg-white p-2.5"
              key={item}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className="skeleton-shimmer h-3.5 w-32 rounded"
                  style={delay}
                />
                <div
                  className="skeleton-shimmer h-4 w-16 rounded-full"
                  style={delay}
                />
              </div>
              <div
                className="skeleton-shimmer h-2.5 w-24 rounded"
                style={delay}
              />
            </div>
          );
        })}
      </div>
    );
  }

  if (variant === "metrics") {
    return (
      <div aria-hidden="true" className="grid min-w-0 gap-3.5">
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {[0, 1].map((item) => {
            const delay = shimmerStyle(item);
            return (
              <div
                className="grid gap-2.5 rounded-2xl border border-[#dce5dd] bg-white p-4 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/4%)]"
                key={item}
              >
                <div
                  className="skeleton-shimmer h-3 w-28 rounded"
                  style={delay}
                />
                <div
                  className="skeleton-shimmer h-7 w-36 rounded"
                  style={delay}
                />
                <div
                  className="skeleton-shimmer h-2.5 w-40 rounded"
                  style={delay}
                />
              </div>
            );
          })}
        </div>
        <div className="grid gap-3 rounded-2xl border border-[#dce5dd] bg-white p-4 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/4%)]">
          <div className="flex items-center justify-between gap-2">
            <div className="skeleton-shimmer h-4 w-40 rounded" />
            <div className="skeleton-shimmer h-5 w-24 rounded-full" />
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((slot) => {
              const delay = shimmerStyle(slot);
              return (
                <div
                  className="grid gap-2 rounded-xl border border-[#e8eee9] bg-[#f5f7f4] p-3"
                  key={slot}
                >
                  <div
                    className="skeleton-shimmer h-2.5 w-24 rounded"
                    style={delay}
                  />
                  <div
                    className="skeleton-shimmer h-5 w-20 rounded"
                    style={delay}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (variant === "list") {
    return (
      <div aria-hidden="true" className="grid min-w-0 gap-2.5">
        {[0, 1, 2].map((item) => {
          const delay = shimmerStyle(item);
          return (
            <div
              className="grid gap-2 rounded-xl border border-[#dce5dd] bg-white p-3.5"
              key={item}
            >
              <div className="flex items-center justify-between gap-3">
                <div
                  className="skeleton-shimmer h-4 w-40 rounded"
                  style={delay}
                />
                <div
                  className="skeleton-shimmer h-4 w-20 rounded"
                  style={delay}
                />
              </div>
              <div
                className="skeleton-shimmer h-3 w-52 max-w-full rounded"
                style={delay}
              />
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div aria-hidden="true" className="grid min-w-0 gap-3">
      {[0, 1, 2].map((item) => {
        const delay = shimmerStyle(item);
        return (
          <div
            className="grid gap-2.5 rounded-2xl border border-[#dce5dd] bg-white p-4 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/4%)]"
            key={item}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="grid gap-1.5">
                <div
                  className="skeleton-shimmer h-4 w-44 rounded"
                  style={delay}
                />
                <div
                  className="skeleton-shimmer h-5 w-24 rounded-full"
                  style={delay}
                />
              </div>
              <div
                className="skeleton-shimmer h-7 w-16 rounded-md"
                style={delay}
              />
            </div>
            <div
              className="skeleton-shimmer h-3 w-48 max-w-full rounded"
              style={delay}
            />
            <div className="grid grid-cols-10 gap-1 pt-1">
              {Array.from({ length: 10 }, (_, idx) => (
                <div
                  className="skeleton-shimmer h-6 rounded-md"
                  key={idx}
                  style={delay}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Displays a 60fps progress bar, percentage badge, adaptive API stage text,
 * and directional shimmer skeletons while awaiting server responses.
 */
export function LoadingMessage({
  children,
  variant = "default",
  completedSteps,
  totalSteps,
  resetKey,
  className = "",
}: {
  children: string;
  variant?: LoadingMessageVariant;
  completedSteps?: number;
  totalSteps?: number;
  resetKey?: string | number;
  className?: string;
}) {
  const { animationsEnabled } = useMotionPreference();
  const { stageLabel, isSlow, barRef, fillRef, percentTextRef } =
    useSmoothProgress(true, {
      completedSteps,
      totalSteps,
      resetKey,
      animationsEnabled,
    });

  const isCompact = variant === "compact";

  return (
    <div
      aria-live="polite"
      className={`no-print grid min-w-0 gap-3 ${className}`}
      role="status"
    >
      <div
        className={`grid min-w-0 gap-2.5 rounded-2xl border transition-colors duration-500 ${
          isSlow
            ? "border-[#ead9a6] bg-[#fffdf5]"
            : "border-[#dce5dd] bg-white"
        } ${
          isCompact
            ? "p-3"
            : "p-4 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/5%)]"
        }`}
      >
        <div className="flex min-w-0 items-center justify-between gap-2.5">
          <span className="flex min-w-0 items-center gap-2 text-sm font-bold text-[#17211b]">
            <Loader2
              aria-hidden="true"
              className={`shrink-0 transition-colors duration-500 ${
                isSlow ? "text-[#b88318]" : "text-[#2f6840]"
              } ${animationsEnabled ? "animate-spin" : ""}`}
              size={isCompact ? 16 : 18}
            />
            <span className="truncate">{children}</span>
          </span>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums transition-colors duration-500 ${
              isSlow
                ? "bg-[#fff4d6] text-[#805d12] ring-1 ring-[#ead9a6]"
                : "bg-[#e8f2ea] text-[#2f6840] ring-1 ring-[#c8decb]"
            }`}
            ref={percentTextRef}
          >
            0%
          </span>
        </div>

        <ProgressBar
          ariaLabel={children}
          barRef={barRef}
          fillRef={fillRef}
          size={isCompact ? "sm" : "md"}
          tone={isSlow ? "amber" : "brand"}
        />

        <p
          className={`m-0 text-xs font-medium transition-colors duration-500 ${
            animationsEnabled ? "motion-stage-label" : ""
          } ${isSlow ? "text-[#805d12]" : "text-[#617067]"}`}
          key={stageLabel}
        >
          {stageLabel}
        </p>
      </div>

      <LoadingSkeletons variant={variant} />
    </div>
  );
}
