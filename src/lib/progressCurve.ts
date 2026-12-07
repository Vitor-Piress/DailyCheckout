export type ProgressStage = {
  stageLabel: string;
  isSlow: boolean;
};

/**
 * Computes a smooth C-infinity asymptotic loading curve in [0, 97]
 * so progress advances continuously from the first frame without sudden jumps.
 */
export function computeTimePercent(elapsedMs: number): number {
  if (elapsedMs <= 0) {
    return 0;
  }
  const fastPhase = 72 * (1 - Math.exp(-elapsedMs / 950));
  const slowTail = 25 * (1 - Math.exp(-elapsedMs / 5500));
  return Math.min(97, fastPhase + slowTail);
}

/**
 * Computes a continuous minimum progress floor based on completed API steps.
 */
export function computeStepFloor(
  completedSteps?: number,
  totalSteps?: number,
): number {
  if (
    typeof totalSteps !== "number" ||
    totalSteps <= 0 ||
    typeof completedSteps !== "number" ||
    completedSteps <= 0
  ) {
    return 0;
  }
  const ratio = Math.min(1, Math.max(0, completedSteps / totalSteps));
  return 8 + ratio * 88;
}

/**
 * Combines the continuous time curve and real completed-step floor, capped at 97%.
 */
export function computeTargetPercent(
  elapsedMs: number,
  completedSteps?: number,
  totalSteps?: number,
): number {
  return Math.min(
    97,
    Math.max(
      computeTimePercent(elapsedMs),
      computeStepFloor(completedSteps, totalSteps),
    ),
  );
}

/**
 * Advances the displayed progress monotonically toward target using
 * frame-rate-independent exponential damping, clamping large frame deltas
 * (e.g. background tab switches) to preserve smooth visual catch-up.
 */
export function stepDampedProgress(
  current: number,
  target: number,
  dtSeconds: number,
  smoothingRate: number,
): number {
  if (target <= current) {
    return current;
  }
  const clampedDt = Math.min(0.05, Math.max(0, dtSeconds));
  const alpha = 1 - Math.exp(-clampedDt * smoothingRate);
  const next = current + (target - current) * alpha;
  if (target - next < 0.05) {
    return target;
  }
  return Math.min(target, next);
}

/**
 * Resolves the human-readable stage caption and slow-response indicator
 * from elapsed loading duration and completed API steps.
 */
export function resolveStageLabel(
  elapsedMs: number,
  completedSteps?: number,
  totalSteps?: number,
  completing?: boolean,
): ProgressStage {
  if (completing) {
    return {
      stageLabel: "Concluído.",
      isSlow: false,
    };
  }

  const hasSteps =
    typeof totalSteps === "number" &&
    totalSteps > 1 &&
    typeof completedSteps === "number";

  if (elapsedMs >= 7500) {
    return {
      stageLabel:
        "Despertando o servidor da API (plano gratuito), só mais um instante...",
      isSlow: true,
    };
  }
  if (elapsedMs >= 3500) {
    return {
      stageLabel: hasSteps
        ? `Sincronizando etapas (${completedSteps}/${totalSteps}) com o servidor...`
        : "Sincronizando dados com o servidor...",
      isSlow: true,
    };
  }
  if (elapsedMs >= 1100) {
    return {
      stageLabel: hasSteps
        ? `Recebendo informações (${completedSteps}/${totalSteps})...`
        : "Buscando informações atualizadas...",
      isSlow: false,
    };
  }
  return {
    stageLabel: "Conectando ao servidor...",
    isSlow: false,
  };
}
