import type { Period } from "../api/types";

function addDaysUtc(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));
  return value.toISOString().slice(0, 10);
}

function diffDaysUtc(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split("-").map(Number);
  const [y2, m2, d2] = toIso.split("-").map(Number);
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000,
  );
}

function getLastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function formatDayMonth(isoDate: string): string {
  const [, month, day] = isoDate.slice(0, 10).split("-");
  return month && day ? `${day}/${month}` : isoDate;
}

export function getPeriodNaturalBounds(
  period: Period,
  referenceDate: string,
): { startDate: string; lastDay: string } {
  if (period === "week") {
    const [year, month, day] = referenceDate.split("-").map(Number);
    const utc = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = utc.getUTCDay();
    const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    utc.setUTCDate(utc.getUTCDate() - daysFromMonday);
    const startDate = utc.toISOString().slice(0, 10);
    return {
      startDate,
      lastDay: addDaysUtc(startDate, 6),
    };
  }

  const year = Number(referenceDate.slice(0, 4));
  const month = Number(referenceDate.slice(5, 7));

  if (period === "month") {
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    const lastDayNum = getLastDayOfMonth(year, month);
    return {
      startDate,
      lastDay: `${year}-${String(month).padStart(2, "0")}-${String(lastDayNum).padStart(2, "0")}`,
    };
  }

  if (period === "quarter") {
    const startMonth = Math.floor((month - 1) / 3) * 3 + 1;
    const endMonth = startMonth + 2;
    const lastDayNum = getLastDayOfMonth(year, endMonth);
    return {
      startDate: `${year}-${String(startMonth).padStart(2, "0")}-01`,
      lastDay: `${year}-${String(endMonth).padStart(2, "0")}-${String(lastDayNum).padStart(2, "0")}`,
    };
  }

  if (period === "semester") {
    const startMonth = month <= 6 ? 1 : 7;
    const endMonth = month <= 6 ? 6 : 12;
    const lastDayNum = getLastDayOfMonth(year, endMonth);
    return {
      startDate: `${year}-${String(startMonth).padStart(2, "0")}-01`,
      lastDay: `${year}-${String(endMonth).padStart(2, "0")}-${String(lastDayNum).padStart(2, "0")}`,
    };
  }

  return {
    startDate: `${year}-01-01`,
    lastDay: `${year}-12-31`,
  };
}

export function getPreviousPeriodRequestDate(
  period: Period,
  referenceDate: string,
): string {
  if (period === "week") {
    return addDaysUtc(referenceDate, -7);
  }
  const [year, month] = referenceDate.split("-").map(Number);
  const deltaMonths =
    period === "month"
      ? -1
      : period === "quarter"
        ? -3
        : period === "semester"
          ? -6
          : -12;
  const idx = year * 12 + (month - 1) + deltaMonths;
  const prevYear = Math.floor(idx / 12);
  const prevMonth = (idx % 12) + 1;
  return `${String(prevYear).padStart(4, "0")}-${String(prevMonth).padStart(2, "0")}-01`;
}

export type ComparisonWindow = {
  currentStartDate: string;
  currentLastDay: string;
  currentUntilDate: string | undefined;
  prevRequestDate: string;
  prevStartDate: string;
  prevLastDay: string;
  prevUntilDate: string | undefined;
  isInProgress: boolean;
  compareLabel: string;
  shortCompareRange: string | null;
};

export function getComparisonWindow(
  period: Period,
  referenceDate: string,
  today: string,
): ComparisonWindow {
  const current = getPeriodNaturalBounds(period, referenceDate);
  const prevRequestDate = getPreviousPeriodRequestDate(period, referenceDate);
  const prev = getPeriodNaturalBounds(period, prevRequestDate);
  const isInProgress = today >= current.startDate && today < current.lastDay;

  if (!isInProgress) {
    const compareLabel =
      period === "week"
        ? "vs. semana anterior"
        : period === "month"
          ? "vs. mês anterior"
          : period === "quarter"
            ? "vs. trimestre anterior"
            : period === "semester"
              ? "vs. semestre anterior"
              : "vs. ano anterior";
    return {
      currentStartDate: current.startDate,
      currentLastDay: current.lastDay,
      currentUntilDate: undefined,
      prevRequestDate,
      prevStartDate: prev.startDate,
      prevLastDay: prev.lastDay,
      prevUntilDate: undefined,
      isInProgress: false,
      compareLabel,
      shortCompareRange: null,
    };
  }

  let prevUntilDate: string;
  if (period === "month") {
    const dayOfMonth = Number(today.slice(8, 10));
    const prevYear = Number(prev.startDate.slice(0, 4));
    const prevMonth = Number(prev.startDate.slice(5, 7));
    const clampedDay = Math.min(dayOfMonth, getLastDayOfMonth(prevYear, prevMonth));
    prevUntilDate = `${prev.startDate.slice(0, 7)}-${String(clampedDay).padStart(2, "0")}`;
  } else {
    const elapsedDays = Math.max(0, diffDaysUtc(current.startDate, today));
    const candidate = addDaysUtc(prev.startDate, elapsedDays);
    prevUntilDate = candidate < prev.lastDay ? candidate : prev.lastDay;
  }

  const shortCompareRange = `${formatDayMonth(prev.startDate)}–${formatDayMonth(prevUntilDate)}`;

  return {
    currentStartDate: current.startDate,
    currentLastDay: current.lastDay,
    currentUntilDate: today,
    prevRequestDate,
    prevStartDate: prev.startDate,
    prevLastDay: prev.lastDay,
    prevUntilDate,
    isInProgress: true,
    compareLabel: `vs. ${shortCompareRange}`,
    shortCompareRange,
  };
}
