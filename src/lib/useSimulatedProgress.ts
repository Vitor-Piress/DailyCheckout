import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  computeTargetPercent,
  resolveStageLabel,
  stepDampedProgress,
  type ProgressStage,
} from "./progressCurve";

export type UseSmoothProgressOptions = {
  completedSteps?: number;
  totalSteps?: number;
  startedAtMs?: number | null;
  resetKey?: string | number;
  animationsEnabled?: boolean;
  showDelayMs?: number;
  finishDurationMs?: number;
  fadeOutDurationMs?: number;
};

export type SmoothProgressController = {
  visible: boolean;
  completing: boolean;
  fadingOut: boolean;
  stageLabel: string;
  isSlow: boolean;
  barRef: RefObject<HTMLDivElement | null>;
  fillRef: RefObject<HTMLDivElement | null>;
  percentTextRef: RefObject<HTMLSpanElement | null>;
};

type ProgressPhaseState = {
  visible: boolean;
  completing: boolean;
  fadingOut: boolean;
};

const INITIAL_STAGE: ProgressStage = {
  stageLabel: "Conectando ao servidor...",
  isSlow: false,
};

const COMPLETED_STAGE: ProgressStage = {
  stageLabel: "Concluído.",
  isSlow: false,
};

/**
 * Drives a 60/120fps loading progress bar directly on DOM refs via
 * requestAnimationFrame and exponential damping, avoiding per-frame
 * React re-renders while keeping stage labels and reduced-motion accessible.
 */
export function useSmoothProgress(
  active: boolean,
  options?: UseSmoothProgressOptions,
): SmoothProgressController {
  const completedSteps = options?.completedSteps;
  const totalSteps = options?.totalSteps;
  const externalStartedAt = options?.startedAtMs;
  const resetKey = options?.resetKey;
  const animationsEnabled = options?.animationsEnabled ?? true;
  const showDelayMs = options?.showDelayMs ?? 0;
  const finishDurationMs = options?.finishDurationMs ?? 0;
  const fadeOutDurationMs = options?.fadeOutDurationMs ?? 160;

  const [phase, setPhase] = useState<ProgressPhaseState>(() => ({
    visible: active && showDelayMs <= 0,
    completing: false,
    fadingOut: false,
  }));
  const [stage, setStage] = useState<ProgressStage>(INITIAL_STAGE);

  const barRef = useRef<HTMLDivElement | null>(null);
  const fillRef = useRef<HTMLDivElement | null>(null);
  const percentTextRef = useRef<HTMLSpanElement | null>(null);

  const originEpochRef = useRef<number>(0);
  const displayedRef = useRef<number>(0);
  const lastRoundedRef = useRef<number>(-1);
  const wasVisibleRef = useRef<boolean>(false);
  const stageRef = useRef<ProgressStage>(INITIAL_STAGE);
  const stepsRef = useRef<{ completedSteps?: number; totalSteps?: number }>({
    completedSteps,
    totalSteps,
  });

  useEffect(() => {
    stepsRef.current = { completedSteps, totalSteps };
  }, [completedSteps, totalSteps]);

  function applyProgressToDom(percent: number): void {
    const clamped = Math.max(0, Math.min(100, percent));
    if (fillRef.current) {
      fillRef.current.style.transform = `translate3d(${(clamped - 100).toFixed(3)}%, 0, 0)`;
    }
    const rounded = Math.round(clamped);
    if (rounded !== lastRoundedRef.current) {
      lastRoundedRef.current = rounded;
      if (percentTextRef.current) {
        percentTextRef.current.textContent = `${rounded}%`;
      }
      if (barRef.current) {
        barRef.current.setAttribute("aria-valuenow", String(rounded));
      }
    }
  }

  // Lifecycle state machine: anti-flicker delay on show and smooth 100% finish-out on hide.
  useEffect(() => {
    const timers: number[] = [];

    if (active) {
      originEpochRef.current =
        typeof externalStartedAt === "number" && externalStartedAt > 0
          ? externalStartedAt
          : Date.now();
      displayedRef.current = 0;
      lastRoundedRef.current = -1;
      stageRef.current = INITIAL_STAGE;

      const shouldShowImmediately = showDelayMs <= 0;
      wasVisibleRef.current = shouldShowImmediately;

      timers.push(
        window.setTimeout(() => {
          setStage((prev) =>
            prev.stageLabel === INITIAL_STAGE.stageLabel &&
            prev.isSlow === INITIAL_STAGE.isSlow
              ? prev
              : INITIAL_STAGE,
          );
          setPhase((prev) =>
            prev.visible === shouldShowImmediately &&
            !prev.completing &&
            !prev.fadingOut
              ? prev
              : {
                  visible: shouldShowImmediately,
                  completing: false,
                  fadingOut: false,
                },
          );
        }, 0),
      );

      if (!shouldShowImmediately) {
        timers.push(
          window.setTimeout(() => {
            wasVisibleRef.current = true;
            setPhase({
              visible: true,
              completing: false,
              fadingOut: false,
            });
          }, showDelayMs),
        );
      }

      return () => {
        for (const timerId of timers) {
          window.clearTimeout(timerId);
        }
      };
    }

    if (wasVisibleRef.current && animationsEnabled && finishDurationMs > 0) {
      stageRef.current = COMPLETED_STAGE;
      timers.push(
        window.setTimeout(() => {
          setStage(COMPLETED_STAGE);
          setPhase({
            visible: true,
            completing: true,
            fadingOut: false,
          });
        }, 0),
      );

      timers.push(
        window.setTimeout(() => {
          setPhase({
            visible: true,
            completing: true,
            fadingOut: true,
          });
        }, finishDurationMs),
      );

      timers.push(
        window.setTimeout(() => {
          wasVisibleRef.current = false;
          setPhase({
            visible: false,
            completing: false,
            fadingOut: false,
          });
        }, finishDurationMs + fadeOutDurationMs),
      );
    } else {
      wasVisibleRef.current = false;
      timers.push(
        window.setTimeout(() => {
          setPhase((prev) =>
            !prev.visible && !prev.completing && !prev.fadingOut
              ? prev
              : {
                  visible: false,
                  completing: false,
                  fadingOut: false,
                },
          );
        }, 0),
      );
    }

    return () => {
      for (const timerId of timers) {
        window.clearTimeout(timerId);
      }
    };
  }, [
    active,
    animationsEnabled,
    externalStartedAt,
    fadeOutDurationMs,
    finishDurationMs,
    resetKey,
    showDelayMs,
  ]);

  // Synchronize DOM refs before browser paint so stage re-renders never reset transform.
  useLayoutEffect(() => {
    if (phase.visible) {
      lastRoundedRef.current = -1;
      applyProgressToDom(displayedRef.current);
    }
  }, [phase.visible, phase.completing, stage.stageLabel, stage.isSlow]);

  // Animation loop: rAF with exponential damping when enabled, discrete 350ms updates when disabled.
  useEffect(() => {
    if (!phase.visible) {
      return;
    }

    if (!animationsEnabled) {
      const updateDiscrete = () => {
        if (phase.completing) {
          displayedRef.current = 100;
          applyProgressToDom(100);
          return;
        }
        const elapsedMs = Math.max(0, Date.now() - originEpochRef.current);
        const { completedSteps: doneSteps, totalSteps: allSteps } =
          stepsRef.current;
        const target = Math.round(
          computeTargetPercent(elapsedMs, doneSteps, allSteps),
        );
        displayedRef.current = Math.max(displayedRef.current, target);
        applyProgressToDom(displayedRef.current);

        const nextStage = resolveStageLabel(
          elapsedMs,
          doneSteps,
          allSteps,
          false,
        );
        if (
          nextStage.stageLabel !== stageRef.current.stageLabel ||
          nextStage.isSlow !== stageRef.current.isSlow
        ) {
          stageRef.current = nextStage;
          setStage(nextStage);
        }
      };

      const syncTimer = window.setTimeout(updateDiscrete, 0);
      if (phase.completing) {
        return () => window.clearTimeout(syncTimer);
      }
      const intervalId = window.setInterval(updateDiscrete, 350);
      return () => {
        window.clearTimeout(syncTimer);
        window.clearInterval(intervalId);
      };
    }

    let rafId = 0;
    let lastFrameMs: number | null = null;

    const tick = (frameNow: number) => {
      const dtSeconds =
        lastFrameMs === null ? 0.016 : (frameNow - lastFrameMs) / 1000;
      lastFrameMs = frameNow;

      if (phase.completing) {
        displayedRef.current = stepDampedProgress(
          displayedRef.current,
          100,
          dtSeconds,
          18,
        );
        applyProgressToDom(displayedRef.current);
        if (displayedRef.current < 100) {
          rafId = window.requestAnimationFrame(tick);
        }
        return;
      }

      const elapsedMs = Math.max(0, Date.now() - originEpochRef.current);
      const { completedSteps: doneSteps, totalSteps: allSteps } =
        stepsRef.current;
      const target = computeTargetPercent(elapsedMs, doneSteps, allSteps);

      displayedRef.current = stepDampedProgress(
        displayedRef.current,
        target,
        dtSeconds,
        6.5,
      );
      applyProgressToDom(displayedRef.current);

      const nextStage = resolveStageLabel(
        elapsedMs,
        doneSteps,
        allSteps,
        false,
      );
      if (
        nextStage.stageLabel !== stageRef.current.stageLabel ||
        nextStage.isSlow !== stageRef.current.isSlow
      ) {
        stageRef.current = nextStage;
        setStage(nextStage);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    animationsEnabled,
    phase.completing,
    phase.visible,
    resetKey,
  ]);

  return {
    visible: phase.visible,
    completing: phase.completing,
    fadingOut: phase.fadingOut,
    stageLabel: stage.stageLabel,
    isSlow: stage.isSlow,
    barRef,
    fillRef,
    percentTextRef,
  };
}
