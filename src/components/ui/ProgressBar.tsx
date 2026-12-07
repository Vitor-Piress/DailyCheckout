import { CheckCircle2, Loader2 } from "lucide-react";
import type { RefObject } from "react";
import { useSmoothProgress } from "../../lib/useSimulatedProgress";
import { useMotionPreference } from "../../ui/motion";

export function ProgressBar({
  percent = 0,
  barRef,
  fillRef,
  size = "md",
  tone = "brand",
  showShimmer = true,
  ariaLabel = "Progresso do carregamento",
  className = "",
}: {
  percent?: number;
  barRef?: RefObject<HTMLDivElement | null>;
  fillRef?: RefObject<HTMLDivElement | null>;
  size?: "sm" | "md";
  tone?: "brand" | "amber";
  showShimmer?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  const { animationsEnabled } = useMotionPreference();
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  const trackClass =
    size === "sm"
      ? "relative h-1.5 w-full overflow-hidden rounded-full bg-[#dce5dd] shadow-[inset_0_1px_2px_rgb(23_33_27/8%)]"
      : "relative h-2.5 w-full overflow-hidden rounded-full bg-[#dce5dd] shadow-[inset_0_1px_2px_rgb(23_33_27/8%)]";

  const fillToneClass =
    tone === "amber"
      ? "from-[#a87412] via-[#c78d1e] to-[#e0aa3e]"
      : "from-[#245534] via-[#2f6840] to-[#569468]";

  const shimmerActive =
    animationsEnabled && showShimmer && (fillRef !== undefined || (clamped > 0 && clamped < 100));

  return (
    <div
      aria-label={ariaLabel}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={clamped}
      className={`${trackClass} ${className}`}
      ref={barRef}
      role="progressbar"
    >
      <div
        className={`progress-fill-base absolute inset-0 overflow-hidden rounded-full bg-gradient-to-r ${fillToneClass} transition-colors duration-500 will-change-transform`}
        ref={fillRef}
        style={
          fillRef
            ? undefined
            : { transform: `translate3d(${clamped - 100}%, 0, 0)` }
        }
      >
        {shimmerActive && (
          <span
            aria-hidden="true"
            className="progress-shimmer-wave pointer-events-none absolute inset-y-0 left-0 w-[200%]"
          />
        )}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7 bg-gradient-to-r from-transparent to-white/30"
        />
      </div>
    </div>
  );
}

/**
 * Compact inline progress feedback shown during API mutations (saves, redemptions, pagination).
 * Suppresses sub-120ms flickers and finishes smoothly to 100% before fading out.
 */
export function InlineMutationProgress({
  active,
  label,
  className = "",
}: {
  active: boolean;
  label: string;
  className?: string;
}) {
  const { animationsEnabled } = useMotionPreference();
  const {
    visible,
    completing,
    fadingOut,
    stageLabel,
    isSlow,
    barRef,
    fillRef,
    percentTextRef,
  } = useSmoothProgress(active, {
    animationsEnabled,
    showDelayMs: 120,
    finishDurationMs: 220,
    fadeOutDurationMs: 160,
  });

  if (!visible) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className={`no-print grid min-w-0 gap-2 rounded-xl border px-3.5 py-2.5 transition-[opacity,background-color,border-color] duration-300 ${
        animationsEnabled && !fadingOut ? "motion-content" : ""
      } ${fadingOut ? "opacity-0 duration-150" : "opacity-100"} ${
        isSlow
          ? "border-[#ead9a6] bg-[#fff9e8]"
          : "border-[#dce5dd] bg-[#f5f7f4]"
      } ${className}`}
      role="status"
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-xs font-bold text-[#17211b]">
          {completing ? (
            <CheckCircle2
              aria-hidden="true"
              className="shrink-0 text-[#2f6840]"
              size={15}
            />
          ) : (
            <Loader2
              aria-hidden="true"
              className={`shrink-0 transition-colors duration-500 ${
                isSlow ? "text-[#b88318]" : "text-[#2f6840]"
              } ${animationsEnabled ? "animate-spin" : ""}`}
              size={15}
            />
          )}
          <span className="truncate">{label}</span>
        </span>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums transition-colors duration-500 ${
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
        ariaLabel={label}
        barRef={barRef}
        fillRef={fillRef}
        showShimmer={!completing}
        size="sm"
        tone={isSlow ? "amber" : "brand"}
      />
      <p
        className={`m-0 text-[11px] font-medium transition-colors duration-500 ${
          animationsEnabled ? "motion-stage-label" : ""
        } ${isSlow ? "text-[#805d12]" : "text-[#617067]"}`}
        key={stageLabel}
      >
        {stageLabel}
      </p>
    </div>
  );
}
