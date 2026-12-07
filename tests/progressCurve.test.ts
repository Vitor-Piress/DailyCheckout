import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeStepFloor,
  computeTargetPercent,
  computeTimePercent,
  resolveStageLabel,
  stepDampedProgress,
} from "../src/lib/progressCurve.ts";

describe("progressCurve", () => {
  it("computes a strictly monotonic C-infinity time curve starting at 0 and capped at 97", () => {
    assert.equal(computeTimePercent(-50), 0);
    assert.equal(computeTimePercent(0), 0);

    const samples = [0, 100, 250, 500, 800, 1500, 3000, 8000, 20000];
    let previous = -1;
    for (const ms of samples) {
      const value = computeTimePercent(ms);
      assert.ok(value > previous, `expected ${value} > ${previous} at ${ms}ms`);
      assert.ok(value <= 97, `expected ${value} <= 97 at ${ms}ms`);
      previous = value;
    }
    assert.ok(computeTimePercent(120_000) <= 97);
  });

  it("computes continuous step floor safely for edge cases", () => {
    assert.equal(computeStepFloor(undefined, undefined), 0);
    assert.equal(computeStepFloor(0, 4), 0);
    assert.equal(computeStepFloor(2, 0), 0);
    assert.equal(computeStepFloor(2, -1), 0);
    assert.equal(computeStepFloor(1, 4), 30);
    assert.equal(computeStepFloor(4, 4), 96);
    assert.equal(computeStepFloor(6, 4), 96);
  });

  it("caps combined target percent at 97", () => {
    const longTarget = computeTargetPercent(100_000, 4, 4);
    assert.ok(longTarget > 96 && longTarget <= 97);
    assert.equal(computeTargetPercent(10_000_000, 4, 4), 97);
    assert.ok(computeTargetPercent(50, 2, 4) >= computeStepFloor(2, 4));
  });

  it("advances damped progress monotonically without overshooting and clamps large dt", () => {
    assert.equal(stepDampedProgress(50, 40, 0.016, 6.5), 50);

    const smallJump = stepDampedProgress(10, 80, 0.05, 6.5);
    const tabSwitchJump = stepDampedProgress(10, 80, 5.0, 6.5);
    assert.equal(tabSwitchJump, smallJump);
    assert.ok(smallJump > 10 && smallJump < 80);

    const snapped = stepDampedProgress(99.97, 100, 0.016, 18);
    assert.equal(snapped, 100);
  });

  it("resolves stage labels across elapsed thresholds, steps, and completion", () => {
    assert.deepEqual(resolveStageLabel(0), {
      stageLabel: "Conectando ao servidor...",
      isSlow: false,
    });
    assert.deepEqual(resolveStageLabel(1200), {
      stageLabel: "Buscando informações atualizadas...",
      isSlow: false,
    });
    assert.deepEqual(resolveStageLabel(1200, 2, 4), {
      stageLabel: "Recebendo informações (2/4)...",
      isSlow: false,
    });
    assert.deepEqual(resolveStageLabel(4000, 3, 4), {
      stageLabel: "Sincronizando etapas (3/4) com o servidor...",
      isSlow: true,
    });
    assert.deepEqual(resolveStageLabel(8000, 3, 4), {
      stageLabel:
        "Despertando o servidor da API (plano gratuito), só mais um instante...",
      isSlow: true,
    });
    assert.deepEqual(resolveStageLabel(500, 1, 4, true), {
      stageLabel: "Concluído.",
      isSlow: false,
    });
  });
});
