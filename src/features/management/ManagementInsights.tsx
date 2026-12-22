import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { m } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getDailyReport,
  getPeriodicReport,
  listExpensesByMonth,
} from "../../api/dailyCheckoutApi";
import { queryKeys, useQueryScope } from "../../api/queryClient";
import type { DailyReport, PeriodicReport } from "../../api/types";
import {
  DistributionDonutChart,
  FinancialTrendChart,
  RankedBarList,
  type DonutSlice,
  type TrendPoint,
} from "../../components/charts/ManagementCharts";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { LoadingMessage } from "../../components/ui/LoadingMessage";
import { Panel } from "../../components/ui/Panel";
import { useDemo } from "../../demo/demoContext";
import { getApiErrorMessage } from "../../lib/errors";
import { getComparisonWindow } from "../../lib/periodComparison";
import {
  addDaysToIsoDate,
  formatCurrency,
  formatIsoDate,
  getCurrentMonth,
  getToday,
  paymentMethodLabel,
} from "../../lib/formatters";
import { useMotionPreference } from "../../ui/motion";
import { MoneyValue } from "../../ui/privacy";
import {
  useManagementLoadingSync,
  useManagementRefreshToken,
} from "./managementContext";

type InsightRange = "today" | "week" | "month" | "quarter";

function getQuarterStartDate(today: string): string {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const startMonth = Math.floor((month - 1) / 3) * 3 + 1;
  return `${year}-${String(startMonth).padStart(2, "0")}-01`;
}

function formatDeltaPct(current: number, previous: number): string | null {
  if (previous <= 0) return null;
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1).replace(".", ",")}%`;
}

function formatShortDay(isoDate: string): string {
  const [, month, day] = isoDate.slice(0, 10).split("-");
  if (!month || !day) return isoDate;
  return `${day}/${month}`;
}

function getDaysBetween(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.slice(0, 10).split("-").map(Number);
  const [y2, m2, d2] = toIso.slice(0, 10).split("-").map(Number);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / 86_400_000);
}

function getSettlementAdminNet(report: DailyReport): number {
  const s = report.settlement;
  if (!s) return 0;
  if (s.persistenceStatus === "closed" && s.closedSettlement) {
    return s.closedSettlement.admin.totalDueCents;
  }
  return s.admin.totalDueCents;
}

function getSettlementOpsDue(report: DailyReport): number {
  const s = report.settlement;
  if (!s) return 0;
  if (s.persistenceStatus === "closed" && s.closedSettlement) {
    return s.closedSettlement.dailyOperatorsTotalDueCents;
  }
  return s.dailyOperatorsTotalDueCents;
}

const rangeOptions: ReadonlyArray<{
  id: InsightRange;
  short: string;
  full: string;
}> = [
  { id: "today", short: "Hoje", full: "Hoje" },
  { id: "week", short: "7 dias", full: "Esta semana" },
  { id: "month", short: "Mês", full: "Este mês" },
  { id: "quarter", short: "Tri", full: "Trimestre" },
];

export function ManagementInsights({
  refreshToken: propRefreshToken,
}: {
  refreshToken?: number;
}) {
  const outletRefreshToken = useManagementRefreshToken();
  const refreshToken = propRefreshToken ?? outletRefreshToken;
  const scope = useQueryScope();
  const navigate = useNavigate();
  const { basePath } = useDemo();
  const { animationsEnabled } = useMotionPreference();

  const [range, setRange] = useState<InsightRange>("month");
  const [chartMode, setChartMode] = useState<"area" | "bar">("area");
  const [mixMode, setMixMode] = useState<"origin" | "secondary">("origin");

  const today = getToday();
  const yesterday = addDaysToIsoDate(today, -1);
  const currentMonth = getCurrentMonth();
  const currentMonthDate = `${currentMonth}-01`;
  const quarterStartDate = getQuarterStartDate(today);

  const isToday = range === "today";
  const periodicPeriod = range === "today" ? "month" : range;
  const currentPeriodicDate =
    range === "week"
      ? today
      : range === "quarter"
        ? quarterStartDate
        : currentMonthDate;
  const comparison = getComparisonWindow(
    periodicPeriod,
    currentPeriodicDate,
    today,
  );

  const dailyQuery = useQuery({
    queryKey: queryKeys.dailyReport(scope, today),
    queryFn: () => getDailyReport(today),
    enabled: isToday,
    staleTime: 30_000,
  });

  const prevDailyQuery = useQuery({
    queryKey: queryKeys.dailyReport(scope, yesterday),
    queryFn: () => getDailyReport(yesterday),
    enabled: isToday,
    staleTime: 60_000,
  });

  const periodicQuery = useQuery({
    queryKey: queryKeys.periodicReport(
      scope,
      periodicPeriod,
      currentPeriodicDate,
      comparison.currentUntilDate,
    ),
    queryFn: () =>
      getPeriodicReport(
        periodicPeriod,
        currentPeriodicDate,
        comparison.currentUntilDate,
      ),
    enabled: !isToday,
    staleTime: 60_000,
  });

  const prevPeriodicQuery = useQuery({
    queryKey: queryKeys.periodicReport(
      scope,
      periodicPeriod,
      comparison.prevRequestDate,
      comparison.prevUntilDate,
    ),
    queryFn: () =>
      getPeriodicReport(
        periodicPeriod,
        comparison.prevRequestDate,
        comparison.prevUntilDate,
      ),
    enabled: !isToday,
    staleTime: 120_000,
  });

  const expensesQuery = useQuery({
    queryKey: queryKeys.expensesByMonth(scope, currentMonth),
    queryFn: () => listExpensesByMonth(currentMonth),
    staleTime: 60_000,
  });

  const lastRefreshTokenRef = useRef(refreshToken);
  useEffect(() => {
    if (lastRefreshTokenRef.current === refreshToken) return;
    lastRefreshTokenRef.current = refreshToken;
    void expensesQuery.refetch();
    if (isToday) {
      void dailyQuery.refetch();
      void prevDailyQuery.refetch();
    } else {
      void periodicQuery.refetch();
      void prevPeriodicQuery.refetch();
    }
  }, [
    dailyQuery,
    expensesQuery,
    isToday,
    periodicQuery,
    prevDailyQuery,
    prevPeriodicQuery,
    refreshToken,
  ]);

  const loading = isToday
    ? dailyQuery.isPending
    : periodicQuery.isPending;

  const isFetching =
    expensesQuery.isFetching ||
    (isToday
      ? dailyQuery.isFetching || prevDailyQuery.isFetching
      : periodicQuery.isFetching || prevPeriodicQuery.isFetching);

  useManagementLoadingSync(isFetching);

  const error = isToday ? dailyQuery.error : periodicQuery.error;

  const upcomingExpense = useMemo(() => {
    const items = expensesQuery.data ?? [];
    const soon = items
      .filter((expense) => {
        if (expense.paidAt) return false;
        const diff = getDaysBetween(today, expense.dueDate);
        return diff >= 0 && diff <= 5;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return soon[0] ?? null;
  }, [expensesQuery.data, today]);

  const computed = useMemo(() => {
    if (isToday) {
      const curr: DailyReport | undefined = dailyQuery.data;
      const prev: DailyReport | undefined = prevDailyQuery.data;
      if (!curr) return null;

      const gross = curr.grossRevenueCents;
      const prevGross = prev?.grossRevenueCents ?? 0;
      const tips = curr.tipsCents ?? 0;
      const products = curr.grossProductsCents ?? 0;
      const packs = curr.packSalesCents ?? 0;
      const standaloneServices = Math.max(0, curr.grossServicesCents - packs);
      const adminNet = getSettlementAdminNet(curr);
      const prevAdminNet = prev ? getSettlementAdminNet(prev) : 0;
      const opsDue = getSettlementOpsDue(curr);
      const margin = gross > 0 ? (adminNet / gross) * 100 : 0;
      const avgTicket =
        curr.serviceCount > 0
          ? Math.round(curr.grossServicesCents / curr.serviceCount)
          : 0;

      const trendPoints: TrendPoint[] = curr.services
        .filter((svc) => svc.totalCents > 0)
        .map((svc) => ({
          label: svc.serviceName.split(" ")[0] ?? svc.serviceName,
          fullLabel: `${svc.serviceName} (${svc.quantity}×)`,
          primaryCents: svc.totalCents,
        }));

      const originSlices: DonutSlice[] = [
        {
          key: "services",
          label: "Serviços",
          valueCents: standaloneServices,
          color: "var(--dc-chart-revenue)",
        },
        {
          key: "products",
          label: "Produtos",
          valueCents: products,
          color: "var(--dc-chart-product)",
        },
        {
          key: "packs",
          label: "Pacotes",
          valueCents: packs,
          color: "var(--dc-chart-pack)",
        },
        {
          key: "tips",
          label: "Gorjetas",
          valueCents: tips,
          color: "var(--dc-chart-tip)",
        },
      ];

      const paymentColors: Record<string, string> = {
        pix: "var(--dc-chart-revenue)",
        credit_card: "var(--dc-chart-pack)",
        debit_card: "var(--dc-chart-product)",
        cash: "var(--dc-chart-tip)",
        other: "var(--dc-text-muted)",
      };

      const secondarySlices: DonutSlice[] = curr.paymentMethods.map((pm) => ({
        key: pm.paymentMethod,
        label: paymentMethodLabel(pm.paymentMethod),
        valueCents: pm.totalCents,
        color: paymentColors[pm.paymentMethod] ?? "var(--dc-text-muted)",
        detail: `${pm.quantity} pgto(s)`,
      }));

      const openDate =
        curr.settlement?.persistenceStatus !== "closed" ? today : null;

      return {
        label: formatIsoDate(today),
        compareLabel: "vs. ontem",
        heroLabel: "Líquido barbearia",
        heroValue: adminNet,
        heroDelta: formatDeltaPct(adminNet, prevAdminNet),
        gross,
        grossDelta: formatDeltaPct(gross, prevGross),
        tips,
        products,
        packs,
        standaloneServices,
        fixedExpenses: 0,
        variableExpenses: opsDue,
        totalExpenses: opsDue,
        margin,
        serviceCount: curr.serviceCount,
        productUnits: curr.productUnitsCount ?? 0,
        avgTicket,
        trendTitle: "Receita por serviço hoje",
        trendPrimaryLabel: "Receita",
        trendSecondaryLabel: undefined,
        trendPoints,
        originSlices,
        secondaryTabLabel: "Pgto",
        secondarySlices,
        openAlert: openDate
          ? {
              title: "Caixa de hoje ainda aberto",
              detail: `Revise os ${curr.serviceCount} atendimentos e feche o caixa ao final do expediente.`,
              targetDate: openDate,
            }
          : null,
        peakDay: null,
        topProduct: curr.products?.[0] ?? null,
        packSalesCount: curr.packSalesCount ?? 0,
        users: curr.users ?? [],
      };
    }

    const curr: PeriodicReport | undefined = periodicQuery.data;
    const prev: PeriodicReport | undefined = prevPeriodicQuery.data;
    if (!curr) return null;

    const gross = curr.grossRevenueCents;
    const prevGross = prev?.grossRevenueCents ?? 0;
    const tips = curr.tipsCents ?? 0;
    const products = curr.grossProductsCents ?? 0;
    const packs = curr.packSalesCents ?? 0;
    const standaloneServices = Math.max(0, curr.grossServicesCents - packs);
    const fixedExpenses = curr.expensesCents;
    const variableExpenses = curr.dailyOperatorsExpenseCents;
    const totalExpenses = curr.totalExpensesCents;
    const net = curr.netRevenueCents;
    const prevNet = prev?.netRevenueCents ?? 0;
    const margin = gross > 0 ? (net / gross) * 100 : 0;
    const avgTicket =
      curr.serviceCount > 0
        ? Math.round(curr.grossServicesCents / curr.serviceCount)
        : 0;

    const days = [...(curr.settlement?.days ?? [])].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
    const trendPoints: TrendPoint[] = days.map((day) => ({
      label: formatShortDay(day.date),
      fullLabel: `${formatIsoDate(day.date)} · ${
        day.status === "closed"
          ? day.closureType === "automatic"
            ? "Fechado (automático)"
            : "Fechado"
          : "Aberto"
      }`,
      primaryCents: Math.max(0, day.adminTotalDueCents),
      secondaryCents: Math.max(0, day.dailyOperatorsTotalDueCents),
      totalCents: day.adminTotalDueCents + day.dailyOperatorsTotalDueCents,
    }));

    let peakDay: { date: string; totalCents: number } | null = null;
    for (const day of days) {
      const total = day.adminTotalDueCents + day.dailyOperatorsTotalDueCents;
      if (!peakDay || total > peakDay.totalCents) {
        peakDay = { date: day.date, totalCents: total };
      }
    }

    const openDays = days.filter((day) => day.status === "open");
    const openAlert =
      openDays.length > 0
        ? {
            title:
              openDays.length === 1
                ? "1 dia aguardando fechamento"
                : `${openDays.length} dias aguardando fechamento`,
            detail:
              openDays.length === 1
                ? `Dia ${formatShortDay(openDays[0].date)} está em aberto.`
                : `Mais antigo: ${formatShortDay(openDays[0].date)} · Mais recente: ${formatShortDay(openDays[openDays.length - 1].date)}`,
            targetDate: openDays[openDays.length - 1].date,
          }
        : null;

    const originSlices: DonutSlice[] = [
      {
        key: "services",
        label: "Serviços",
        valueCents: standaloneServices,
        color: "var(--dc-chart-revenue)",
      },
      {
        key: "products",
        label: "Produtos",
        valueCents: products,
        color: "var(--dc-chart-product)",
      },
      {
        key: "packs",
        label: "Pacotes",
        valueCents: packs,
        color: "var(--dc-chart-pack)",
      },
      {
        key: "tips",
        label: "Gorjetas",
        valueCents: tips,
        color: "var(--dc-chart-tip)",
      },
    ];

    const teamPalette = [
      "var(--dc-chart-revenue)",
      "var(--dc-chart-pack)",
      "var(--dc-chart-tip)",
      "var(--dc-chart-product)",
    ];
    const secondarySlices: DonutSlice[] = (curr.users ?? []).map((u, idx) => ({
      key: u.userId ?? `unknown-${idx}`,
      label: u.userName.split(" ")[0] ?? u.userName,
      valueCents: u.grossRevenueCents,
      color: teamPalette[idx % teamPalette.length],
      detail: `${u.serviceCount} atendimentos`,
    }));

    const endDateLabel =
      range === "week" ? addDaysToIsoDate(curr.endDate, -1) : curr.endDate;

    return {
      label: `${formatShortDay(curr.startDate)} – ${formatShortDay(endDateLabel)}`,
      compareLabel: comparison.compareLabel,
      heroLabel: "Resultado líquido",
      heroValue: net,
      heroDelta: formatDeltaPct(net, prevNet),
      gross,
      grossDelta: formatDeltaPct(gross, prevGross),
      tips,
      products,
      packs,
      standaloneServices,
      fixedExpenses,
      variableExpenses,
      totalExpenses,
      margin,
      serviceCount: curr.serviceCount,
      productUnits: curr.productUnitsCount ?? 0,
      avgTicket,
      trendTitle: "Movimento diário (Admin vs. Operadores)",
      trendPrimaryLabel: "Barbearia (Admin)",
      trendSecondaryLabel: "Operadores",
      trendPoints,
      originSlices,
      secondaryTabLabel: "Equipe",
      secondarySlices,
      openAlert,
      peakDay,
      topProduct: curr.products?.[0] ?? null,
      packSalesCount: curr.packSalesCount ?? 0,
      users: curr.users ?? [],
    };
  }, [
    comparison.compareLabel,
    dailyQuery.data,
    isToday,
    periodicQuery.data,
    prevDailyQuery.data,
    prevPeriodicQuery.data,
    range,
    today,
  ]);

  const maxUserGross = Math.max(
    1,
    ...(computed?.users.map((u) => u.grossRevenueCents) ?? [1]),
  );

  const compTotal =
    computed && computed.gross > 0 ? computed.gross : 1;
  const compProfitPct = computed
    ? Math.max(0, Math.min(100, (Math.max(0, computed.heroValue) / compTotal) * 100))
    : 0;
  const compVarPct = computed
    ? Math.max(0, Math.min(100 - compProfitPct, (computed.variableExpenses / compTotal) * 100))
    : 0;
  const compFixPct = computed
    ? Math.max(0, Math.min(100 - compProfitPct - compVarPct, (computed.fixedExpenses / compTotal) * 100))
    : 0;

  return (
    <div className="grid min-w-0 gap-4">
      {/* Range selector */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div
          aria-label="Período dos insights"
          className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap"
          role="group"
        >
          {rangeOptions.map((option) => {
            const active = range === option.id;
            return (
              <button
                aria-pressed={active}
                className={`min-h-9 rounded-full border px-2.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? "border-transparent bg-[var(--dc-brand)] text-white"
                    : "border-[var(--dc-border)] bg-[var(--dc-surface)] text-[var(--dc-text-muted)] hover:border-[var(--dc-brand-border)] hover:text-[var(--dc-brand-text)]"
                }`}
                key={option.id}
                onClick={() => setRange(option.id)}
                type="button"
              >
                <span className="sm:hidden">{option.short}</span>
                <span className="hidden sm:inline">{option.full}</span>
              </button>
            );
          })}
        </div>
        {computed && (
          <span className="text-xs font-semibold text-[var(--dc-text-muted)]">
            {computed.label}
          </span>
        )}
      </div>

      {loading && (
        <LoadingMessage
          resetKey={`${scope}|${range}|${refreshToken}`}
          variant="metrics"
        >
          Carregando insights financeiros...
        </LoadingMessage>
      )}

      {!loading && error && (
        <EmptyState
          action={
            <Button
              className="!min-h-10 inline-flex items-center gap-1.5 px-3.5 text-sm"
              onClick={() => {
                void (isToday ? dailyQuery.refetch() : periodicQuery.refetch());
              }}
              type="button"
              variant="secondary"
            >
              <RefreshCw size={15} />
              <span>Tentar novamente</span>
            </Button>
          }
          icon={<AlertCircle size={28} />}
          title="Não foi possível carregar os insights"
          variant="error"
        >
          {getApiErrorMessage(error, "Verifique sua conexão e tente novamente.")}
        </EmptyState>
      )}

      {!loading && !error && computed && (
        <div className="motion-content grid min-w-0 gap-4">
          {/* Actionable Alerts */}
          {(computed.openAlert || upcomingExpense) && (
            <div
              className={`grid gap-2.5 ${
                computed.openAlert && upcomingExpense ? "sm:grid-cols-2" : ""
              }`}
            >
              {computed.openAlert && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] px-3.5 py-3 text-xs text-[var(--dc-warn)]">
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <AlertTriangle className="mt-0.5 shrink-0" size={16} />
                    <div className="min-w-0">
                      <strong className="block font-bold">
                        {computed.openAlert.title}
                      </strong>
                      <span className="block opacity-90">
                        {computed.openAlert.detail}
                      </span>
                    </div>
                  </div>
                  <button
                    className="shrink-0 rounded-lg border border-current/30 bg-white/15 px-3 py-1.5 font-bold transition hover:bg-white/25"
                    onClick={() =>
                      navigate(
                        `${basePath}/gestao/diario?date=${computed.openAlert?.targetDate}`,
                      )
                    }
                    type="button"
                  >
                    Revisar
                  </button>
                </div>
              )}

              {upcomingExpense && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface)] px-3.5 py-3 text-xs">
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <CalendarClock
                      className="mt-0.5 shrink-0 text-[var(--dc-brand-text)]"
                      size={16}
                    />
                    <div className="min-w-0">
                      <strong className="block truncate font-bold text-[var(--dc-text)]">
                        {upcomingExpense.description}
                      </strong>
                      <span className="block text-[var(--dc-text-muted)] tabular-nums">
                        <MoneyValue>
                          {formatCurrency(upcomingExpense.amountCents)}
                        </MoneyValue>{" "}
                        · vence {formatIsoDate(upcomingExpense.dueDate)}
                      </span>
                    </div>
                  </div>
                  <button
                    className="shrink-0 rounded-lg border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] px-3 py-1.5 font-bold text-[var(--dc-text)] transition hover:border-[var(--dc-brand-border)]"
                    onClick={() => navigate(`${basePath}/gestao/despesas`)}
                    type="button"
                  >
                    Ver
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Hero KPI Hierarchy */}
          <div className="grid min-w-0 gap-2.5 lg:grid-cols-[1.35fr_1fr_1fr_1fr] lg:gap-3.5">
            <div className="grid min-w-0 gap-2.5 rounded-2xl border border-[var(--dc-border)] border-t-[3px] border-t-[var(--dc-brand)] bg-[var(--dc-surface)] p-4 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/5%)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--dc-text-muted)]">
                  {computed.heroLabel}
                </span>
                <span className="rounded-full border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--dc-brand-text)]">
                  {computed.margin.toFixed(1).replace(".", ",")}%
                </span>
              </div>
              <div>
                <strong
                  className={`block text-[1.7rem] font-extrabold leading-tight tracking-tight tabular-nums sm:text-3xl ${
                    computed.heroValue < 0
                      ? "text-[var(--dc-danger)]"
                      : "text-[var(--dc-brand-text)]"
                  }`}
                >
                  <MoneyValue>{formatCurrency(computed.heroValue)}</MoneyValue>
                </strong>
                {computed.heroDelta && (
                  <p className="m-0 mt-1 flex items-center gap-1 text-xs text-[var(--dc-text-muted)]">
                    {computed.heroDelta.startsWith("-") ? (
                      <TrendingDown
                        className="text-[var(--dc-danger)]"
                        size={14}
                      />
                    ) : (
                      <TrendingUp
                        className="text-[var(--dc-brand-text)]"
                        size={14}
                      />
                    )}
                    <span
                      className={`font-bold ${
                        computed.heroDelta.startsWith("-")
                          ? "text-[var(--dc-danger)]"
                          : "text-[var(--dc-brand-text)]"
                      }`}
                    >
                      {computed.heroDelta}
                    </span>
                    <span>{computed.compareLabel}</span>
                  </p>
                )}
              </div>
              <div className="grid gap-1.5 pt-0.5">
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--dc-border)]">
                  <m.div
                    animate={{ width: `${compProfitPct}%` }}
                    initial={animationsEnabled ? { width: 0 } : false}
                    style={{ backgroundColor: "var(--dc-chart-revenue)" }}
                    transition={
                      animationsEnabled
                        ? { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0 }
                    }
                  />
                  <m.div
                    animate={{ width: `${compVarPct}%` }}
                    initial={animationsEnabled ? { width: 0 } : false}
                    style={{ backgroundColor: "var(--dc-chart-tip)" }}
                    transition={
                      animationsEnabled
                        ? { duration: 0.6, delay: 0.08, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0 }
                    }
                  />
                  <m.div
                    animate={{ width: `${compFixPct}%` }}
                    initial={animationsEnabled ? { width: 0 } : false}
                    style={{ backgroundColor: "var(--dc-chart-expense)" }}
                    transition={
                      animationsEnabled
                        ? { duration: 0.6, delay: 0.14, ease: [0.22, 1, 0.36, 1] }
                        : { duration: 0 }
                    }
                  />
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--dc-text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <i
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: "var(--dc-chart-revenue)" }}
                    />
                    Lucro {Math.round(compProfitPct)}%
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <i
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: "var(--dc-chart-tip)" }}
                    />
                    {isToday ? "Op." : "Comis."} {Math.round(compVarPct)}%
                  </span>
                  {!isToday && (
                    <span className="inline-flex items-center gap-1">
                      <i
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: "var(--dc-chart-expense)" }}
                      />
                      Fixas {Math.round(compFixPct)}%
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 lg:contents">
              <div className="grid min-w-0 content-between gap-1.5 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/4%)] lg:p-4">
                <span className="text-xs font-bold uppercase tracking-wide text-[var(--dc-text-muted)]">
                  Receita bruta
                </span>
                <strong className="truncate text-lg font-extrabold tracking-tight tabular-nums text-[var(--dc-text)] sm:text-xl">
                  <MoneyValue>{formatCurrency(computed.gross)}</MoneyValue>
                </strong>
                <span className="truncate text-xs tabular-nums text-[var(--dc-text-muted)]">
                  {computed.grossDelta ? (
                    `${computed.grossDelta} ${computed.compareLabel}`
                  ) : (
                    <>
                      Gorj.: +
                      <MoneyValue>{formatCurrency(computed.tips)}</MoneyValue>
                    </>
                  )}
                </span>
              </div>

              <div className="grid min-w-0 content-between gap-1.5 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/4%)] lg:p-4">
                <span className="text-xs font-bold uppercase tracking-wide text-[var(--dc-text-muted)]">
                  {isToday ? "Repasse op." : "Despesas"}
                </span>
                <strong className="truncate text-lg font-extrabold tracking-tight tabular-nums text-[var(--dc-danger)] sm:text-xl">
                  <MoneyValue>
                    {formatCurrency(computed.totalExpenses)}
                  </MoneyValue>
                </strong>
                <span className="truncate text-xs tabular-nums text-[var(--dc-text-muted)]">
                  {isToday ? (
                    "50% serv. + gorjetas"
                  ) : (
                    <>
                      Fixas{" "}
                      <MoneyValue>
                        {formatCurrency(computed.fixedExpenses)}
                      </MoneyValue>
                    </>
                  )}
                </span>
              </div>

              <div className="col-span-2 flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/4%)] lg:col-span-1 lg:flex-col lg:items-start lg:justify-between lg:p-4">
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wide text-[var(--dc-text-muted)]">
                    Ticket médio
                  </span>
                  <strong className="text-lg font-extrabold tracking-tight tabular-nums text-[var(--dc-text)] sm:text-xl">
                    <MoneyValue>{formatCurrency(computed.avgTicket)}</MoneyValue>
                  </strong>
                </div>
                <div className="text-right text-xs tabular-nums text-[var(--dc-text-muted)] lg:text-left">
                  <div className="font-semibold text-[var(--dc-text)]">
                    {computed.serviceCount}{" "}
                    {computed.serviceCount === 1 ? "atendimento" : "atendimentos"}
                  </div>
                  <div>{computed.productUnits} un. de produtos</div>
                </div>
              </div>
            </div>
          </div>

          {/* Animated Charts Grid */}
          <div className="grid min-w-0 gap-4 lg:grid-cols-[1.35fr_1fr]">
            <Panel className="grid min-w-0 gap-3 !p-4 sm:!p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="m-0 truncate text-sm font-bold text-[var(--dc-text)] sm:text-base">
                    {computed.trendTitle}
                  </h2>
                  {computed.trendSecondaryLabel && (
                    <div className="mt-1 flex items-center gap-3 text-xs text-[var(--dc-text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <i
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: "var(--dc-chart-revenue)" }}
                        />
                        {computed.trendPrimaryLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <i
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: "var(--dc-chart-tip)" }}
                        />
                        {computed.trendSecondaryLabel}
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex rounded-lg border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-0.5 text-xs">
                  <button
                    className={`rounded-md px-2 py-1 font-semibold transition ${
                      chartMode === "area"
                        ? "bg-[var(--dc-surface)] text-[var(--dc-text)] shadow-sm"
                        : "text-[var(--dc-text-muted)]"
                    }`}
                    onClick={() => setChartMode("area")}
                    type="button"
                  >
                    Área
                  </button>
                  <button
                    className={`rounded-md px-2 py-1 font-semibold transition ${
                      chartMode === "bar"
                        ? "bg-[var(--dc-surface)] text-[var(--dc-text)] shadow-sm"
                        : "text-[var(--dc-text-muted)]"
                    }`}
                    onClick={() => setChartMode("bar")}
                    type="button"
                  >
                    Barras
                  </button>
                </div>
              </div>
              <FinancialTrendChart
                ariaLabel={computed.trendTitle}
                data={computed.trendPoints}
                mode={isToday ? "bar" : chartMode}
                primaryLabel={computed.trendPrimaryLabel}
                secondaryLabel={computed.trendSecondaryLabel}
              />
            </Panel>

            <Panel className="grid min-w-0 gap-3 !p-4 sm:!p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-sm font-bold text-[var(--dc-text)] sm:text-base">
                  Distribuição
                </h2>
                <div className="flex rounded-lg border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-0.5 text-xs">
                  <button
                    className={`rounded-md px-2 py-1 font-semibold transition ${
                      mixMode === "origin"
                        ? "bg-[var(--dc-surface)] text-[var(--dc-text)] shadow-sm"
                        : "text-[var(--dc-text-muted)]"
                    }`}
                    onClick={() => setMixMode("origin")}
                    type="button"
                  >
                    Origem
                  </button>
                  <button
                    className={`rounded-md px-2 py-1 font-semibold transition ${
                      mixMode === "secondary"
                        ? "bg-[var(--dc-surface)] text-[var(--dc-text)] shadow-sm"
                        : "text-[var(--dc-text-muted)]"
                    }`}
                    onClick={() => setMixMode("secondary")}
                    type="button"
                  >
                    {computed.secondaryTabLabel}
                  </button>
                </div>
              </div>
              <DistributionDonutChart
                centerLabel="Total"
                centerValue={formatCurrency(computed.gross).replace(",00", "")}
                slices={
                  mixMode === "origin"
                    ? computed.originSlices
                    : computed.secondarySlices
                }
              />
            </Panel>
          </div>

          {/* Radar de Insights + Team */}
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <Panel className="grid min-w-0 content-start gap-3 !p-4 sm:!p-5">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="text-[var(--dc-brand-text)]"
                  size={17}
                />
                <h2 className="m-0 text-sm font-bold text-[var(--dc-text)] sm:text-base">
                  Radar de Insights
                </h2>
              </div>

              <div className="grid gap-2.5 text-xs">
                <div className="flex gap-2.5 rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]">
                    <ShoppingBag size={15} />
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-[var(--dc-text)]">
                      Produtos representam{" "}
                      {computed.gross > 0
                        ? `${Math.round((computed.products / computed.gross) * 100)}%`
                        : "0%"}{" "}
                      da receita
                    </strong>
                    <span className="text-[var(--dc-text-muted)]">
                      {computed.topProduct ? (
                        <>
                          Destaque: {computed.topProduct.productName} (
                          {computed.topProduct.unitsCount} un. ·{" "}
                          <MoneyValue>
                            {formatCurrency(computed.topProduct.totalCents)}
                          </MoneyValue>
                          ).
                        </>
                      ) : (
                        "Nenhuma venda avulsa de produto neste período."
                      )}
                    </span>
                  </div>
                </div>

                {computed.peakDay && computed.peakDay.totalCents > 0 && (
                  <div className="flex gap-2.5 rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] text-[var(--dc-warn)]">
                      <TrendingUp size={15} />
                    </span>
                    <div className="min-w-0">
                      <strong className="block text-[var(--dc-text)]">
                        Melhor dia: {formatIsoDate(computed.peakDay.date)}
                      </strong>
                      <span className="text-[var(--dc-text-muted)]">
                        Movimentação total de{" "}
                        <MoneyValue>
                          {formatCurrency(computed.peakDay.totalCents)}
                        </MoneyValue>{" "}
                        entre barbearia e operadores.
                      </span>
                    </div>
                  </div>
                )}

                {computed.packs > 0 && (
                  <div className="flex gap-2.5 rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]">
                      <CalendarClock size={15} />
                    </span>
                    <div className="min-w-0">
                      <strong className="block text-[var(--dc-text)]">
                        Pacotes:{" "}
                        <MoneyValue>{formatCurrency(computed.packs)}</MoneyValue>
                      </strong>
                      <span className="text-[var(--dc-text-muted)]">
                        {computed.packSalesCount}{" "}
                        {computed.packSalesCount === 1
                          ? "venda registrada"
                          : "vendas registradas"}{" "}
                        no período. Acompanhe os resgates no Diário.
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </Panel>

            <Panel className="grid min-w-0 content-start gap-3 !p-4 sm:!p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="text-[var(--dc-brand-text)]" size={17} />
                  <h2 className="m-0 text-sm font-bold text-[var(--dc-text)] sm:text-base">
                    Desempenho da Equipe
                  </h2>
                </div>
                <button
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--dc-brand-text)] hover:underline"
                  onClick={() => navigate(`${basePath}/gestao/relatorios`)}
                  type="button"
                >
                  <span>Detalhes</span>
                  <ArrowRight size={13} />
                </button>
              </div>
              <RankedBarList
                emptyMessage="Nenhum atendimento registrado neste período."
                items={computed.users.map((u, idx) => ({
                  id: u.userId ?? `unknown-${idx}`,
                  label: u.userName,
                  detail: (
                    <>
                      {u.serviceCount} atend.
                      {(u.tipsCents ?? 0) > 0 && (
                        <>
                          {" "}
                          · gorj.{" "}
                          <MoneyValue>
                            {formatCurrency(u.tipsCents ?? 0)}
                          </MoneyValue>
                        </>
                      )}
                    </>
                  ),
                  valueCents: u.grossRevenueCents,
                  sharePct: (u.grossRevenueCents / maxUserGross) * 100,
                }))}
              />
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
