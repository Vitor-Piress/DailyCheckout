import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getComparisonWindow,
  getPeriodNaturalBounds,
} from "../src/lib/periodComparison.ts";

describe("periodComparison", () => {
  it("computes mid-month apples-to-apples comparison window", () => {
    const win = getComparisonWindow("month", "2026-12-01", "2026-12-20");
    assert.equal(win.isInProgress, true);
    assert.equal(win.currentUntilDate, "2026-12-20");
    assert.equal(win.prevRequestDate, "2026-11-01");
    assert.equal(win.prevUntilDate, "2026-11-20");
    assert.equal(win.compareLabel, "vs. 01/11–20/11");
  });

  it("clamps month-end comparison to shorter previous month", () => {
    const win = getComparisonWindow("month", "2026-03-01", "2026-03-30");
    assert.equal(win.isInProgress, true);
    assert.equal(win.currentUntilDate, "2026-03-30");
    assert.equal(win.prevUntilDate, "2026-02-28");
    assert.equal(win.compareLabel, "vs. 01/02–28/02");
  });

  it("omits untilDate for completed past months", () => {
    const win = getComparisonWindow("month", "2026-11-01", "2026-12-20");
    assert.equal(win.isInProgress, false);
    assert.equal(win.currentUntilDate, undefined);
    assert.equal(win.prevUntilDate, undefined);
    assert.equal(win.compareLabel, "vs. mês anterior");
  });

  it("computes mid-week and completed-week windows", () => {
    const mid = getComparisonWindow("week", "2026-12-17", "2026-12-17");
    assert.equal(mid.isInProgress, true);
    assert.equal(mid.currentStartDate, "2026-12-14");
    assert.equal(mid.currentUntilDate, "2026-12-17");
    assert.equal(mid.prevStartDate, "2026-12-07");
    assert.equal(mid.prevUntilDate, "2026-12-10");
    assert.equal(mid.compareLabel, "vs. 07/12–10/12");

    const done = getComparisonWindow("week", "2026-12-20", "2026-12-20");
    assert.equal(done.isInProgress, false);
    assert.equal(done.prevUntilDate, undefined);
  });

  it("computes mid-quarter comparison window", () => {
    const bounds = getPeriodNaturalBounds("quarter", "2026-10-01");
    assert.deepEqual(bounds, {
      startDate: "2026-10-01",
      lastDay: "2026-12-31",
    });

    const win = getComparisonWindow("quarter", "2026-10-01", "2026-12-20");
    assert.equal(win.isInProgress, true);
    assert.equal(win.prevStartDate, "2026-07-01");
    assert.equal(win.prevUntilDate, "2026-09-19");
    assert.equal(win.compareLabel, "vs. 01/07–19/09");
  });
});
