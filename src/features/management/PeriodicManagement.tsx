import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Printer,
  RefreshCw,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError } from "../../api/client";
import { getPeriodicReport } from "../../api/dailyCheckoutApi";
import { queryKeys, useQueryScope } from "../../api/queryClient";
import type { Period, PeriodicReport } from "../../api/types";
import { useAuth } from "../../auth/authContext";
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
  monthOptions,
  paymentMethodLabel,
  productCategoryLabel,
} from "../../lib/formatters";
import {
  useManagementLoadingSync,
  useManagementRefreshToken,
} from "./managementContext";
import { MoneyValue } from "../../ui/privacy";

type ReportSubTab = "dre" | "team" | "mix" | "days";

const compactPeriodOptions: ReadonlyArray<{
  value: Period;
  short: string;
  full: string;
}> = [
  { value: "week", short: "Sem", full: "Semana" },
  { value: "month", short: "Mês", full: "Mês" },
  { value: "quarter", short: "Tri", full: "Trimestre" },
  { value: "semester", short: "Sem.", full: "Semestre" },
  { value: "year", short: "Ano", full: "Ano" },
];

function getWeekStart(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = value.getUTCDay();
  const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  value.setUTCDate(value.getUTCDate() - daysFromMonday);
  return value.toISOString().slice(0, 10);
}

function formatDeltaPct(curr: number, prev: number): string {
  if (prev === 0) return "—";
  const pct = ((curr - prev) / Math.abs(prev)) * 100;
  return `${pct > 0 ? "+" : ""}${pct.toFixed(1).replace(".", ",")}%`;
}

function formatShortDay(isoDate: string): string {
  const [, month, day] = isoDate.slice(0, 10).split("-");
  return month && day ? `${day}/${month}` : isoDate;
}

function PeriodicPrintReport({
  period,
  report,
  reportEndDate,
}: {
  period: Period;
  report: PeriodicReport;
  reportEndDate: string;
}) {
  const reportTipsCents = report.tipsCents ?? 0;
  const reportServicesCents =
    report.grossServicesCents ?? report.grossRevenueCents - reportTipsCents;
  const reportProductsCents = report.grossProductsCents ?? 0;
  const operatorsTipsCents = report.dailyOperatorsExpense.tipsCents ?? 0;

  return (
    <article className="periodic-print-only">
      <header className="print-report-header">
        <p className="print-eyebrow">DailyCheckout</p>
        <h1>Relatório periódico</h1>
        <p>
          {period === "week" ? "Semana" : "Período"}:{" "}
          {formatIsoDate(report.startDate)} a {formatIsoDate(reportEndDate)}
        </p>
      </header>

      <section className="print-section">
        <h2>Resumo geral</h2>
        <div className="print-metrics">
          <div>
            <span>Receita bruta</span>
            <strong>{formatCurrency(report.grossRevenueCents)}</strong>
            {reportTipsCents > 0 && (
              <span>Gorjetas: + {formatCurrency(reportTipsCents)}</span>
            )}
            {(report.packSalesCents ?? 0) > 0 && (
              <span>
                Pacotes: {formatCurrency(report.packSalesCents ?? 0)} (
                {report.packSalesCount ?? 0} vend.)
              </span>
            )}
          </div>
          <div>
            <span>Faturamento de serviços</span>
            <strong>{formatCurrency(reportServicesCents)}</strong>
            <span>
              {report.serviceCount}{" "}
              {report.serviceCount === 1 ? "atendimento" : "atendimentos"}
            </span>
          </div>
          <div>
            <span>Faturamento de produtos</span>
            <strong>{formatCurrency(reportProductsCents)}</strong>
            <span>
              {report.productUnitsCount ?? 0} un. ·{" "}
              {report.productSalesCount ?? 0}{" "}
              {(report.productSalesCount ?? 0) === 1 ? "venda" : "vendas"}
            </span>
          </div>
          <div>
            <span>Lucro / Resultado líquido</span>
            <strong>{formatCurrency(report.netRevenueCents)}</strong>
            <span>Despesas: {formatCurrency(report.totalExpensesCents)}</span>
          </div>
        </div>
      </section>

      {((report.productsByCategory?.length ?? 0) > 0 ||
        (report.products?.length ?? 0) > 0) && (
        <section className="print-section">
          <h2>Vendas de produtos no período</h2>
          {(report.productsByCategory?.length ?? 0) > 0 && (
            <>
              <h3>Por categoria</h3>
              <table className="print-table">
                <thead>
                  <tr>
                    <th>Categoria</th>
                    <th>Vendas</th>
                    <th>Unidades</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(report.productsByCategory ?? []).map((item) => (
                    <tr key={item.category}>
                      <td>{productCategoryLabel(item.category)}</td>
                      <td>{item.saleCount}</td>
                      <td>{item.unitsCount}</td>
                      <td>{formatCurrency(item.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {(report.products?.length ?? 0) > 0 && (
            <>
              <h3>Por produto</h3>
              <table className="print-table">
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Categoria</th>
                    <th>Unidades</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(report.products ?? []).map((item) => (
                    <tr key={item.productId}>
                      <td>{item.productName}</td>
                      <td>{productCategoryLabel(item.category)}</td>
                      <td>{item.unitsCount}</td>
                      <td>{formatCurrency(item.totalCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      )}

      <section className="print-section">
        <h2>Composição das despesas</h2>
        <div className="print-metrics">
          <div>
            <span>Despesas lançadas (Contas/Fixas)</span>
            <strong>{formatCurrency(report.expensesCents)}</strong>
            <span>
              {report.expenseCount}{" "}
              {report.expenseCount === 1 ? "lançamento" : "lançamentos"}
            </span>
          </div>
          <div>
            <span>
              {operatorsTipsCents > 0
                ? "Comissão operadores (50% + gorjetas — variável)"
                : "Comissão operadores (50% — variável)"}
            </span>
            <strong>{formatCurrency(report.dailyOperatorsExpenseCents)}</strong>
            <span>
              {report.dailyOperatorsExpense.serviceCount}{" "}
              {report.dailyOperatorsExpense.serviceCount === 1
                ? "atendimento"
                : "atendimentos"}
            </span>
          </div>
          <div>
            <span>Total de despesas</span>
            <strong>{formatCurrency(report.totalExpensesCents)}</strong>
          </div>
          <div>
            <span>Lucro / Resultado líquido</span>
            <strong>{formatCurrency(report.netRevenueCents)}</strong>
          </div>
        </div>
        {report.dailyOperatorsExpense.operators.length > 0 && (
          <>
            <h3>Detalhamento da comissão por operador</h3>
            <table className="print-table">
              <thead>
                <tr>
                  <th>Operador</th>
                  <th>Serviços</th>
                  <th>Bruto serviços</th>
                  {operatorsTipsCents > 0 && <th>Gorjetas</th>}
                  <th>Comissão / Despesa</th>
                  <th>Parte Admin (50%)</th>
                </tr>
              </thead>
              <tbody>
                {report.dailyOperatorsExpense.operators.map((operator) => (
                  <tr key={operator.userId}>
                    <td>{operator.userName}</td>
                    <td>{operator.serviceCount}</td>
                    <td>{formatCurrency(operator.grossServicesCents)}</td>
                    {operatorsTipsCents > 0 && (
                      <td>{formatCurrency(operator.tipsCents ?? 0)}</td>
                    )}
                    <td>{formatCurrency(operator.expenseCents)}</td>
                    <td>{formatCurrency(operator.adminShareCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>

      <section className="print-section">
        <h2>Despesas por forma de pagamento</h2>
        <table className="print-table">
          <thead>
            <tr>
              <th>Forma de pagamento</th>
              <th>Quantidade</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {report.expensesByPaymentMethod.map((payment) => (
              <tr key={payment.paymentMethod}>
                <td>{paymentMethodLabel(payment.paymentMethod)}</td>
                <td>{payment.quantity}</td>
                <td>{formatCurrency(payment.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="print-section">
        <h2>Atendimentos por usuário</h2>
        <table className="print-table">
          <thead>
            <tr>
              <th>Usuário</th>
              <th>Perfil</th>
              <th>Atendimentos</th>
              <th>Receita bruta</th>
              <th>Serviços realizados</th>
            </tr>
          </thead>
          <tbody>
            {(report.users ?? []).map((user) => (
              <tr key={user.userId ?? "unknown-author"}>
                <td>{user.userName}</td>
                <td>
                  {user.role === "admin"
                    ? "Administrador"
                    : user.role === "daily_operator"
                      ? "Operador diário"
                      : "Não identificado"}
                </td>
                <td>{user.serviceCount}</td>
                <td>{formatCurrency(user.grossRevenueCents)}</td>
                <td>
                  {user.services
                    .map(
                      (service) =>
                        `${service.serviceName} (${service.quantity} — ${formatCurrency(service.totalCents)})`,
                    )
                    .join("; ") || "Nenhum"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {report.settlement && (
        <section className="print-section">
          <h2>Dias do período</h2>
          <p>
            Dias fechados: {report.settlement.closedDaysCount} · Dias abertos:{" "}
            {report.settlement.openDaysCount}
          </p>
          <table className="print-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Status</th>
                <th>Admin</th>
                <th>Operadores</th>
              </tr>
            </thead>
            <tbody>
              {report.settlement.days.map((day) => (
                <tr key={day.date}>
                  <td>{formatIsoDate(day.date)}</td>
                  <td>
                    {day.status === "closed"
                      ? day.closureType === "automatic"
                        ? "Fechado (automático)"
                        : "Fechado"
                      : "Aberto"}
                  </td>
                  <td>{formatCurrency(day.adminTotalDueCents)}</td>
                  <td>{formatCurrency(day.dailyOperatorsTotalDueCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <footer className="print-report-footer">
        Documento gerado pelo DailyCheckout · © Vitor Pires 2026
      </footer>
    </article>
  );
}

export function PeriodicManagement({
  refreshToken: propRefreshToken,
}: {
  refreshToken?: number;
}) {
  const outletRefreshToken = useManagementRefreshToken();
  const refreshToken = propRefreshToken ?? outletRefreshToken;
  const { role } = useAuth();
  const scope = useQueryScope();
  const navigate = useNavigate();
  const { basePath } = useDemo();

  const [period, setPeriod] = useState<Period>("month");
  const [subTab, setSubTab] = useState<ReportSubTab>("dre");
  const [comparePrevious, setComparePrevious] = useState(true);
  const currentMonth = getCurrentMonth();
  const currentYear = currentMonth.slice(0, 4);
  const currentMonthNumber = currentMonth.slice(5, 7);
  const [referenceMonthNumber, setReferenceMonthNumber] =
    useState(currentMonthNumber);
  const [referenceYear, setReferenceYear] = useState(currentYear);
  const [referenceDate, setReferenceDate] = useState(getToday);
  const [errorDismissed, setErrorDismissed] = useState(false);
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);
  const [expandedUserKey, setExpandedUserKey] = useState<string | null>(null);

  const requestDate =
    period === "week"
      ? referenceDate
      : `${referenceYear}-${referenceMonthNumber}-01`;
  const comparison = getComparisonWindow(period, requestDate, getToday());
  const requestKey = `${scope}|${period}|${requestDate}|${refreshToken}`;

  const periodicQuery = useQuery({
    queryKey: queryKeys.periodicReport(scope, period, requestDate),
    queryFn: () => getPeriodicReport(period, requestDate),
    staleTime: 60_000,
  });

  const prevPeriodicQuery = useQuery({
    queryKey: queryKeys.periodicReport(
      scope,
      period,
      comparison.prevRequestDate,
      comparison.prevUntilDate,
    ),
    queryFn: () =>
      getPeriodicReport(
        period,
        comparison.prevRequestDate,
        comparison.prevUntilDate,
      ),
    enabled: comparePrevious,
    staleTime: 120_000,
  });

  const lastRefreshTokenRef = useRef(refreshToken);
  useEffect(() => {
    if (lastRefreshTokenRef.current === refreshToken) return;
    lastRefreshTokenRef.current = refreshToken;
    void periodicQuery.refetch();
    if (comparePrevious) void prevPeriodicQuery.refetch();
  }, [comparePrevious, periodicQuery, prevPeriodicQuery, refreshToken]);

  const report = periodicQuery.data ?? null;
  const prevReport = comparePrevious ? (prevPeriodicQuery.data ?? null) : null;
  const loading = periodicQuery.isPending;
  const error =
    !errorDismissed && periodicQuery.error
      ? periodicQuery.error instanceof ApiError &&
        periodicQuery.error.status === 403
        ? "Este relatório é restrito ao perfil administrador."
        : getApiErrorMessage(
            periodicQuery.error,
            "Não foi possível carregar o relatório periódico.",
          )
      : null;

  useManagementLoadingSync(
    periodicQuery.isFetching ||
      (comparePrevious && prevPeriodicQuery.isFetching),
  );

  function periodStartMonth(value: Period, month: string): string {
    const monthNumber = Number(month);
    if (value === "quarter") {
      return String(Math.floor((monthNumber - 1) / 3) * 3 + 1).padStart(2, "0");
    }
    if (value === "semester") {
      return monthNumber <= 6 ? "01" : "07";
    }
    if (value === "year") {
      return "01";
    }
    return month;
  }

  function changePeriod(value: Period) {
    setErrorDismissed(false);
    setSelectedDayDate(null);
    setPeriod(value);
    if (value === "week") {
      setReferenceDate(getToday());
    } else {
      setReferenceMonthNumber((month) => periodStartMonth(value, month));
    }
  }

  function changeReferenceMonth(value: string) {
    if (!value) return;
    setErrorDismissed(false);
    setSelectedDayDate(null);
    const [year, month] = value.split("-");
    if (year && month) {
      setReferenceYear(year);
      setReferenceMonthNumber(month);
    }
  }

  const referenceMonth =
    /^\d{4}$/.test(referenceYear) && /^\d{2}$/.test(referenceMonthNumber)
      ? `${referenceYear}-${referenceMonthNumber}`
      : "";
  const referenceMonthIndex = referenceMonth
    ? Number(referenceYear) * 12 + Number(referenceMonthNumber) - 1
    : null;
  const currentMonthIndex =
    Number(currentYear) * 12 + Number(currentMonthNumber) - 1;
  const minimumMonthIndex = 2000 * 12;

  function navigateReferenceMonth(direction: number) {
    if (referenceMonthIndex === null) return;
    const targetMonthIndex = referenceMonthIndex + direction;
    if (targetMonthIndex < minimumMonthIndex || targetMonthIndex > currentMonthIndex) {
      return;
    }
    const year = Math.floor(targetMonthIndex / 12).toString();
    const month = String((targetMonthIndex % 12) + 1).padStart(2, "0");
    changeReferenceMonth(`${year}-${month}`);
  }

  const periodMonthOptions =
    period === "quarter"
      ? [
          { value: "01", label: "Jan - Mar" },
          { value: "04", label: "Abr - Jun" },
          { value: "07", label: "Jul - Set" },
          { value: "10", label: "Out - Dez" },
        ]
      : period === "semester"
        ? [
            { value: "01", label: "Jan - Jun" },
            { value: "07", label: "Jul - Dez" },
          ]
        : monthOptions;

  const reportEndDate =
    report && period === "week"
      ? addDaysToIsoDate(report.endDate, -1)
      : report?.endDate;
  const displayedWeekStart = report?.startDate ?? getWeekStart(referenceDate);
  const displayedWeekEnd =
    reportEndDate ?? addDaysToIsoDate(displayedWeekStart, 6);

  const stepAmount = period === "month" ? 1 : period === "quarter" ? 3 : 6;
  const navBtnClass =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] text-[var(--dc-brand-text)] transition hover:border-[var(--dc-brand)] hover:bg-[var(--dc-brand-soft)] disabled:cursor-not-allowed disabled:opacity-40";
  const inputClass =
    "h-10 min-w-0 rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] px-3 text-sm font-semibold text-[var(--dc-text)] focus-visible:outline-2 focus-visible:outline-[var(--dc-brand)]";

  const aggregatedServices = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; totalCents: number }>();
    for (const user of report?.users ?? []) {
      for (const svc of user.services) {
        const prev = map.get(svc.serviceTypeId) ?? {
          name: svc.serviceName,
          qty: 0,
          totalCents: 0,
        };
        prev.qty += svc.quantity;
        prev.totalCents += svc.totalCents;
        map.set(svc.serviceTypeId, prev);
      }
    }
    return [...map.entries()]
      .map(([id, item]) => ({ id, ...item }))
      .sort((a, b) => b.totalCents - a.totalCents);
  }, [report?.users]);

  const sortedDays = useMemo(() => {
    return [...(report?.settlement?.days ?? [])].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  }, [report?.settlement?.days]);

  const activeDay = useMemo(() => {
    if (sortedDays.length === 0) return null;
    if (selectedDayDate) {
      const found = sortedDays.find((d) => d.date === selectedDayDate);
      if (found) return found;
    }
    return sortedDays[sortedDays.length - 1];
  }, [selectedDayDate, sortedDays]);

  const trendPoints: TrendPoint[] = useMemo(() => {
    return sortedDays.map((day) => ({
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
  }, [sortedDays]);

  const revenueMixSlices: DonutSlice[] = useMemo(() => {
    if (!report) return [];
    const packs = report.packSalesCents ?? 0;
    const standalone = Math.max(0, report.grossServicesCents - packs);
    const products = report.grossProductsCents ?? 0;
    const tips = report.tipsCents ?? 0;
    return [
      {
        key: "services",
        label: "Serviços",
        valueCents: standalone,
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
  }, [report]);

  const renderDreRow = (
    label: string,
    curr: number,
    prev: number | null,
    kind: "normal" | "minus" | "total" | "result" = "normal",
  ) => {
    const isBold = kind === "total" || kind === "result";
    const rowBg =
      kind === "result"
        ? "bg-[var(--dc-brand-soft)] border-y border-[var(--dc-brand-border)]"
        : kind === "total"
          ? "bg-[var(--dc-surface-muted)]"
          : "";
    const valColor =
      kind === "minus"
        ? "text-[var(--dc-danger)]"
        : kind === "result"
          ? curr < 0
            ? "text-[var(--dc-danger)]"
            : "text-[var(--dc-brand-text)]"
          : "text-[var(--dc-text)]";
    const prefix = kind === "minus" ? "−" : "";
    const delta = prev !== null ? formatDeltaPct(curr, prev) : null;
    const goodDelta =
      prev !== null ? (kind === "minus" ? curr <= prev : curr >= prev) : true;

    return (
      <tr className={rowBg}>
        <td
          className={`px-3.5 py-2.5 text-[var(--dc-text)] ${isBold ? "font-bold" : ""}`}
        >
          {label}
        </td>
        <td
          className={`whitespace-nowrap px-3 py-2.5 text-right tabular-nums ${isBold ? "font-extrabold" : "font-semibold"} ${valColor}`}
        >
          <MoneyValue>
            {prefix}
            {formatCurrency(curr)}
          </MoneyValue>
        </td>
        {comparePrevious && (
          <>
            <td className="hidden whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-[var(--dc-text-muted)] sm:table-cell">
              {prev !== null ? (
                <MoneyValue>
                  {prefix}
                  {formatCurrency(prev)}
                </MoneyValue>
              ) : (
                "—"
              )}
            </td>
            <td
              className={`whitespace-nowrap px-3 py-2.5 text-right font-bold tabular-nums ${
                delta && delta !== "—"
                  ? goodDelta
                    ? "text-[var(--dc-brand-text)]"
                    : "text-[var(--dc-danger)]"
                  : "text-[var(--dc-text-muted)]"
              }`}
            >
              {delta ?? "—"}
            </td>
          </>
        )}
      </tr>
    );
  };

  return (
    <div className="grid min-w-0 gap-4">
      {/* Period Selector & Controls (no-print) */}
      <div className="no-print grid min-w-0 gap-3 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)] sm:p-4">
        <div
          aria-label="Tipo de período"
          className="grid grid-cols-5 gap-1"
          role="group"
        >
          {compactPeriodOptions.map((option) => {
            const active = period === option.value;
            return (
              <button
                aria-pressed={active}
                className={`min-h-9 rounded-xl px-1 py-1.5 text-xs font-bold transition ${
                  active
                    ? "bg-[var(--dc-brand)] text-white"
                    : "border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] text-[var(--dc-text-muted)] hover:text-[var(--dc-brand-text)]"
                }`}
                key={option.value}
                onClick={() => changePeriod(option.value)}
                type="button"
              >
                <span className="sm:hidden">{option.short}</span>
                <span className="hidden sm:inline">{option.full}</span>
              </button>
            );
          })}
        </div>

        {/* Period Navigation */}
        {period === "week" ? (
          <div className="flex items-center gap-1.5">
            <button
              aria-label="Semana anterior"
              className={navBtnClass}
              disabled={referenceDate <= "2000-01-01"}
              onClick={() => {
                setErrorDismissed(false);
                setSelectedDayDate(null);
                setReferenceDate(addDaysToIsoDate(referenceDate, -7));
              }}
              type="button"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="flex h-10 flex-1 items-center justify-center rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] px-3 text-xs font-bold tabular-nums text-[var(--dc-text)] sm:text-sm">
              {formatIsoDate(displayedWeekStart)} –{" "}
              {formatIsoDate(displayedWeekEnd)}
            </div>
            <button
              aria-label="Próxima semana"
              className={navBtnClass}
              disabled={referenceDate >= getToday()}
              onClick={() => {
                setErrorDismissed(false);
                setSelectedDayDate(null);
                setReferenceDate(addDaysToIsoDate(referenceDate, 7));
              }}
              type="button"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        ) : (
          <div
            className={`grid gap-2 ${
              period === "year" ? "" : "sm:grid-cols-[minmax(0,1fr)_7rem]"
            }`}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <button
                aria-label="Período anterior"
                className={navBtnClass}
                disabled={
                  period === "year"
                    ? referenceYear <= "2000"
                    : referenceMonthIndex === null ||
                      referenceMonthIndex <= minimumMonthIndex
                }
                onClick={() =>
                  period === "year"
                    ? changeReferenceMonth(
                        `${Number(referenceYear) - 1}-${referenceMonthNumber}`,
                      )
                    : navigateReferenceMonth(-stepAmount)
                }
                type="button"
              >
                <ChevronLeft size={18} />
              </button>
              {period === "year" ? (
                <input
                  aria-label="Ano de referência"
                  className={`${inputClass} flex-1 text-center tabular-nums`}
                  inputMode="numeric"
                  max={currentYear}
                  min="2000"
                  onChange={(event) => {
                    if (event.target.value) {
                      changeReferenceMonth(
                        `${event.target.value}-${referenceMonthNumber}`,
                      );
                    }
                  }}
                  type="number"
                  value={referenceYear}
                />
              ) : (
                <select
                  aria-label="Referência do período"
                  className={`${inputClass} flex-1 cursor-pointer`}
                  onChange={(event) =>
                    changeReferenceMonth(`${referenceYear}-${event.target.value}`)
                  }
                  value={referenceMonthNumber}
                >
                  {periodMonthOptions.map((option) => (
                    <option
                      disabled={
                        referenceYear === currentYear &&
                        option.value > currentMonthNumber
                      }
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              )}
              <button
                aria-label="Próximo período"
                className={navBtnClass}
                disabled={
                  period === "year"
                    ? referenceYear >= currentYear
                    : referenceMonthIndex === null ||
                      referenceMonthIndex >= currentMonthIndex
                }
                onClick={() =>
                  period === "year"
                    ? changeReferenceMonth(
                        `${Number(referenceYear) + 1}-${referenceMonthNumber}`,
                      )
                    : navigateReferenceMonth(stepAmount)
                }
                type="button"
              >
                <ChevronRight size={18} />
              </button>
            </div>
            {period !== "year" && (
              <input
                aria-label="Ano"
                className={`${inputClass} tabular-nums`}
                inputMode="numeric"
                max={currentYear}
                min="2000"
                onChange={(event) => {
                  if (event.target.value) {
                    changeReferenceMonth(
                      `${event.target.value}-${referenceMonthNumber}`,
                    );
                  }
                }}
                type="number"
                value={referenceYear}
              />
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 text-xs sm:flex sm:items-center sm:justify-between">
          <label className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] px-3 font-semibold text-[var(--dc-text)]">
            <input
              checked={comparePrevious}
              className="accent-[var(--dc-brand)]"
              onChange={(event) => setComparePrevious(event.target.checked)}
              type="checkbox"
            />
            <span>
              {comparison.shortCompareRange
                ? `Comparar (${comparison.shortCompareRange})`
                : "Comparar anterior"}
            </span>
          </label>
          <button
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] px-3 font-bold text-[var(--dc-brand-text)] transition hover:opacity-90"
            onClick={() => window.print()}
            type="button"
          >
            <Printer aria-hidden="true" size={15} />
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </div>

      {loading && (
        <LoadingMessage resetKey={requestKey} variant="metrics">
          Carregando relatório periódico...
        </LoadingMessage>
      )}

      {error && (
        <EmptyState
          action={
            <Button
              className="!min-h-10 inline-flex items-center gap-1.5 px-3.5 text-sm"
              onClick={() => {
                setErrorDismissed(false);
                void periodicQuery.refetch();
              }}
              type="button"
              variant="secondary"
            >
              <RefreshCw size={15} />
              <span>Tentar novamente</span>
            </Button>
          }
          icon={<AlertCircle size={28} />}
          title="Não foi possível carregar o relatório periódico"
          variant="error"
        >
          {error}
        </EmptyState>
      )}

      {!loading && !error && report && (
        <>
          <div
            className="periodic-screen-area motion-content grid min-w-0 gap-4"
            key={`${period}-${referenceMonth}-${requestDate}`}
          >
            {/* Sub-View Navigation */}
            <div
              aria-label="Seções do relatório"
              className="grid grid-cols-4 gap-1.5 text-xs"
              role="tablist"
            >
              {(
                [
                  { id: "dre", short: "DRE", full: "DRE & Resumo" },
                  { id: "team", short: "Equipe", full: "Equipe & Comissões" },
                  { id: "mix", short: "Mix", full: "Produtos & Serviços" },
                  { id: "days", short: "Dias", full: "Fechamentos" },
                ] as const
              ).map((tab) => {
                const active = subTab === tab.id;
                return (
                  <button
                    aria-selected={active}
                    className={`min-h-9 rounded-full border px-2 py-1.5 font-bold transition ${
                      active
                        ? "border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]"
                        : "border-[var(--dc-border)] bg-[var(--dc-surface)] text-[var(--dc-text-muted)]"
                    }`}
                    key={tab.id}
                    onClick={() => setSubTab(tab.id)}
                    role="tab"
                    type="button"
                  >
                    <span className="sm:hidden">{tab.short}</span>
                    <span className="hidden sm:inline">{tab.full}</span>
                  </button>
                );
              })}
            </div>

            {/* Sub-view 1: DRE & Resumo */}
            {subTab === "dre" && (() => {
              const packs = report.packSalesCents ?? 0;
              const prevPacks = prevReport?.packSalesCents ?? 0;
              const standalone = Math.max(0, report.grossServicesCents - packs);
              const prevStandalone = prevReport
                ? Math.max(0, prevReport.grossServicesCents - prevPacks)
                : null;
              const products = report.grossProductsCents ?? 0;
              const prevProducts = prevReport
                ? (prevReport.grossProductsCents ?? 0)
                : null;
              const tips = report.tipsCents ?? 0;
              const prevTips = prevReport ? (prevReport.tipsCents ?? 0) : null;
              const margin =
                report.grossRevenueCents > 0
                  ? (report.netRevenueCents / report.grossRevenueCents) * 100
                  : 0;

              return (
                <div className="grid min-w-0 gap-4 lg:grid-cols-[1.2fr_1fr]">
                  <Panel className="overflow-hidden !p-0">
                    <div className="flex items-center justify-between gap-2 border-b border-[var(--dc-border)] px-4 py-3">
                      <div>
                        <h2 className="m-0 text-sm font-bold text-[var(--dc-text)] sm:text-base">
                          DRE Simplificado
                        </h2>
                        <p className="m-0 text-xs text-[var(--dc-text-muted)]">
                          {formatIsoDate(report.startDate)} a{" "}
                          {formatIsoDate(reportEndDate ?? report.endDate)}
                        </p>
                      </div>
                      <span className="rounded-full border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--dc-brand-text)]">
                        Margem {margin.toFixed(1).replace(".", ",")}%
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-[var(--dc-border)] text-left text-[var(--dc-text-muted)]">
                            <th className="px-3.5 py-2 font-semibold">Linha</th>
                            <th className="px-3 py-2 text-right font-semibold">
                              Atual
                            </th>
                            {comparePrevious && (
                              <>
                                <th className="hidden px-3 py-2 text-right font-semibold sm:table-cell">
                                  Anterior
                                </th>
                                <th className="px-3 py-2 text-right font-semibold">
                                  Δ
                                </th>
                              </>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {renderDreRow(
                            "(+) Serviços avulsos",
                            standalone,
                            prevStandalone,
                          )}
                          {renderDreRow(
                            "(+) Produtos (100% loja)",
                            products,
                            prevProducts,
                          )}
                          {renderDreRow(
                            "(+) Pacotes vendidos",
                            packs,
                            prevReport ? prevPacks : null,
                          )}
                          {renderDreRow("(+) Gorjetas", tips, prevTips)}
                          {renderDreRow(
                            "(=) Receita bruta",
                            report.grossRevenueCents,
                            prevReport?.grossRevenueCents ?? null,
                            "total",
                          )}
                          {renderDreRow(
                            "(−) Comissões & gorj. op.",
                            report.dailyOperatorsExpenseCents,
                            prevReport?.dailyOperatorsExpenseCents ?? null,
                            "minus",
                          )}
                          {renderDreRow(
                            "(−) Despesas lançadas",
                            report.expensesCents,
                            prevReport?.expensesCents ?? null,
                            "minus",
                          )}
                          {renderDreRow(
                            "(=) Resultado líquido",
                            report.netRevenueCents,
                            prevReport?.netRevenueCents ?? null,
                            "result",
                          )}
                        </tbody>
                      </table>
                    </div>
                    <p className="m-3 rounded-xl border border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] px-3 py-2 text-xs text-[var(--dc-warn)]">
                      A comissão de operadores é variável e atualizada
                      diariamente conforme novos atendimentos são registrados.
                    </p>
                  </Panel>

                  <Panel className="grid min-w-0 content-start gap-3 !p-4 sm:!p-5">
                    <div>
                      <h2 className="m-0 text-sm font-bold text-[var(--dc-text)] sm:text-base">
                        Evolução diária no período
                      </h2>
                      <div className="mt-1 flex items-center gap-3 text-xs text-[var(--dc-text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <i
                            className="h-2.5 w-2.5 rounded-sm"
                            style={{ backgroundColor: "var(--dc-chart-revenue)" }}
                          />
                          Admin
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <i
                            className="h-2.5 w-2.5 rounded-sm"
                            style={{ backgroundColor: "var(--dc-chart-tip)" }}
                          />
                          Operadores
                        </span>
                      </div>
                    </div>
                    <FinancialTrendChart
                      ariaLabel="Evolução diária entre admin e operadores"
                      data={trendPoints}
                      heightClass="h-56"
                      mode="area"
                      primaryLabel="Barbearia (Admin)"
                      secondaryLabel="Operadores"
                    />
                  </Panel>
                </div>
              );
            })()}

            {/* Sub-view 2: Equipe & Comissões */}
            {subTab === "team" && (
              <div className="grid gap-3">
                {(report.users ?? []).length === 0 ? (
                  <Panel className="text-center text-sm text-[var(--dc-text-muted)]">
                    Nenhum atendimento encontrado para este período.
                  </Panel>
                ) : (
                  <>
                    {/* Mobile stacked cards */}
                    <div className="grid gap-2.5 sm:hidden">
                      {report.users.map((user) => {
                        const key = user.userId ?? "unknown";
                        const isOp = user.role === "daily_operator";
                        const opExp = isOp
                          ? report.dailyOperatorsExpense.operators.find(
                              (op) => op.userId === user.userId,
                            )
                          : undefined;
                        const commission = opExp?.expenseCents ?? 0;
                        const shopShare = isOp
                          ? (opExp?.adminShareCents ??
                            user.adminShareCents ??
                            0)
                          : user.grossRevenueCents;
                        const expanded = expandedUserKey === key;

                        return (
                          <article
                            className="grid gap-2.5 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 text-xs"
                            key={key}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <strong className="block text-sm text-[var(--dc-text)]">
                                  {user.userName}
                                </strong>
                                <span className="text-[var(--dc-text-muted)]">
                                  {isOp
                                    ? "Operador diário"
                                    : user.role === "admin"
                                      ? "Administrador"
                                      : "Não identificado"}{" "}
                                  · {user.serviceCount} atend.
                                </span>
                              </div>
                              <strong className="text-sm font-extrabold tabular-nums text-[var(--dc-brand-text)]">
                                <MoneyValue>
                                  {formatCurrency(shopShare)}
                                </MoneyValue>
                              </strong>
                            </div>
                            <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                              <div className="rounded-lg bg-[var(--dc-surface-muted)] p-2">
                                <span className="block text-[11px] text-[var(--dc-text-muted)]">
                                  Bruto
                                </span>
                                <b className="text-[var(--dc-text)]">
                                  <MoneyValue>
                                    {formatCurrency(
                                      user.grossServicesCents ??
                                        user.grossRevenueCents,
                                    ).replace(",00", "")}
                                  </MoneyValue>
                                </b>
                              </div>
                              <div className="rounded-lg bg-[var(--dc-surface-muted)] p-2">
                                <span className="block text-[11px] text-[var(--dc-text-muted)]">
                                  Gorjetas
                                </span>
                                <b className="text-[var(--dc-brand-text)]">
                                  <MoneyValue>
                                    +
                                    {formatCurrency(user.tipsCents ?? 0).replace(
                                      ",00",
                                      "",
                                    )}
                                  </MoneyValue>
                                </b>
                              </div>
                              <div className="rounded-lg bg-[var(--dc-surface-muted)] p-2">
                                <span className="block text-[11px] text-[var(--dc-text-muted)]">
                                  Comissão
                                </span>
                                <b
                                  className={
                                    commission > 0
                                      ? "text-[var(--dc-danger)]"
                                      : "text-[var(--dc-text-muted)]"
                                  }
                                >
                                  {commission > 0 ? (
                                    <MoneyValue>
                                      {formatCurrency(commission).replace(
                                        ",00",
                                        "",
                                      )}
                                    </MoneyValue>
                                  ) : (
                                    "—"
                                  )}
                                </b>
                              </div>
                            </div>
                            {user.services.length > 0 && (
                              <>
                                <button
                                  className="w-fit font-bold text-[var(--dc-brand-text)]"
                                  onClick={() =>
                                    setExpandedUserKey(expanded ? null : key)
                                  }
                                  type="button"
                                >
                                  {expanded
                                    ? "Ocultar serviços ▲"
                                    : "Ver serviços ▼"}
                                </button>
                                {expanded && (
                                  <ul className="m-0 grid list-none gap-1 border-t border-[var(--dc-border)] p-0 pt-2">
                                    {user.services.map((svc) => (
                                      <li
                                        className="flex justify-between tabular-nums"
                                        key={svc.serviceTypeId}
                                      >
                                        <span className="text-[var(--dc-text-secondary)]">
                                          {svc.quantity}× {svc.serviceName}
                                        </span>
                                        <b>
                                          <MoneyValue>
                                            {formatCurrency(svc.totalCents)}
                                          </MoneyValue>
                                        </b>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </>
                            )}
                          </article>
                        );
                      })}
                    </div>

                    {/* Desktop table */}
                    <Panel className="hidden overflow-hidden !p-0 sm:block">
                      <div className="border-b border-[var(--dc-border)] px-4 py-3">
                        <h2 className="m-0 text-sm font-bold text-[var(--dc-text)]">
                          Equipe & Comissões
                        </h2>
                        <p className="m-0 text-xs text-[var(--dc-text-muted)]">
                          Comissão variável inclui 50% serviços + 100% gorjetas
                          + bônus de pacote/fidelidade.
                        </p>
                      </div>
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-[var(--dc-border)] text-left text-[var(--dc-text-muted)]">
                            <th className="px-4 py-2.5 font-semibold">
                              Profissional
                            </th>
                            <th className="px-3 py-2.5 text-right font-semibold">
                              Atend.
                            </th>
                            <th className="px-3 py-2.5 text-right font-semibold">
                              Bruto serv.
                            </th>
                            <th className="px-3 py-2.5 text-right font-semibold">
                              Gorjetas
                            </th>
                            <th className="px-3 py-2.5 text-right font-semibold">
                              Comissão (Desp.)
                            </th>
                            <th className="px-4 py-2.5 text-right font-semibold">
                              Parte Loja
                            </th>
                          </tr>
                        </thead>
                        <tbody className="tabular-nums">
                          {report.users.map((user) => {
                            const isOp = user.role === "daily_operator";
                            const opExp = isOp
                              ? report.dailyOperatorsExpense.operators.find(
                                  (op) => op.userId === user.userId,
                                )
                              : undefined;
                            const commission = opExp?.expenseCents ?? 0;
                            const shopShare = isOp
                              ? (opExp?.adminShareCents ??
                                user.adminShareCents ??
                                0)
                              : user.grossRevenueCents;
                            return (
                              <tr
                                className="border-b border-[var(--dc-border)] last:border-b-0"
                                key={user.userId ?? "unknown"}
                              >
                                <td className="px-4 py-3">
                                  <strong className="text-[var(--dc-text)]">
                                    {user.userName}
                                  </strong>
                                  <span className="block text-[var(--dc-text-muted)]">
                                    {isOp
                                      ? "Operador diário"
                                      : user.role === "admin"
                                        ? "Administrador"
                                        : "Não identificado"}
                                  </span>
                                </td>
                                <td className="px-3 py-3 text-right">
                                  {user.serviceCount}
                                </td>
                                <td className="px-3 py-3 text-right font-semibold">
                                  <MoneyValue>
                                    {formatCurrency(
                                      user.grossServicesCents ??
                                        user.grossRevenueCents,
                                    )}
                                  </MoneyValue>
                                </td>
                                <td className="px-3 py-3 text-right text-[var(--dc-brand-text)]">
                                  <MoneyValue>
                                    +{formatCurrency(user.tipsCents ?? 0)}
                                  </MoneyValue>
                                </td>
                                <td
                                  className={`px-3 py-3 text-right ${
                                    commission > 0
                                      ? "font-bold text-[var(--dc-danger)]"
                                      : "text-[var(--dc-text-muted)]"
                                  }`}
                                >
                                  {commission > 0 ? (
                                    <MoneyValue>
                                      {formatCurrency(commission)}
                                    </MoneyValue>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right font-bold text-[var(--dc-brand-text)]">
                                  <MoneyValue>
                                    {formatCurrency(shopShare)}
                                  </MoneyValue>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </Panel>
                  </>
                )}
              </div>
            )}

            {/* Sub-view 3: Mix */}
            {subTab === "mix" && (
              <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                <Panel className="grid min-w-0 gap-3 !p-4 sm:!p-5">
                  <h2 className="m-0 text-sm font-bold text-[var(--dc-text)]">
                    Origem da Receita
                  </h2>
                  <DistributionDonutChart
                    centerLabel="Receita"
                    centerValue={formatCurrency(
                      report.grossRevenueCents,
                    ).replace(",00", "")}
                    slices={revenueMixSlices}
                  />
                </Panel>

                <Panel className="grid min-w-0 content-start gap-3 !p-4 sm:!p-5">
                  <h2 className="m-0 text-sm font-bold text-[var(--dc-text)]">
                    Despesas por Forma de Pagamento
                  </h2>
                  <RankedBarList
                    barColor="var(--dc-chart-expense)"
                    emptyMessage="Nenhuma despesa registrada neste período."
                    items={(() => {
                      const maxVal = Math.max(
                        1,
                        ...report.expensesByPaymentMethod.map(
                          (x) => x.totalCents,
                        ),
                      );
                      return report.expensesByPaymentMethod.map((pm) => ({
                        id: pm.paymentMethod,
                        label: paymentMethodLabel(pm.paymentMethod),
                        detail: `${pm.quantity} lançamento(s)`,
                        valueCents: pm.totalCents,
                        sharePct: (pm.totalCents / maxVal) * 100,
                      }));
                    })()}
                  />
                </Panel>

                <Panel className="grid min-w-0 content-start gap-3 !p-4 sm:!p-5">
                  <h2 className="m-0 text-sm font-bold text-[var(--dc-text)]">
                    Top Serviços
                  </h2>
                  <RankedBarList
                    barColor="var(--dc-chart-revenue)"
                    emptyMessage="Nenhum serviço registrado neste período."
                    items={(() => {
                      const maxVal = Math.max(
                        1,
                        ...aggregatedServices.map((x) => x.totalCents),
                      );
                      return aggregatedServices.map((svc) => ({
                        id: svc.id,
                        label: svc.name,
                        detail: `${svc.qty}×`,
                        valueCents: svc.totalCents,
                        sharePct: (svc.totalCents / maxVal) * 100,
                      }));
                    })()}
                  />
                </Panel>

                <Panel className="grid min-w-0 content-start gap-3 !p-4 sm:!p-5">
                  <h2 className="m-0 text-sm font-bold text-[var(--dc-text)]">
                    Top Produtos (100% loja)
                  </h2>
                  <RankedBarList
                    barColor="var(--dc-chart-product)"
                    emptyMessage="Nenhum produto vendido neste período."
                    items={(() => {
                      const products = report.products ?? [];
                      const maxVal = Math.max(
                        1,
                        ...products.map((x) => x.totalCents),
                      );
                      return products.map((prod) => ({
                        id: prod.productId,
                        label: prod.productName,
                        detail: `${prod.unitsCount} un. · ${productCategoryLabel(prod.category)}`,
                        valueCents: prod.totalCents,
                        sharePct: (prod.totalCents / maxVal) * 100,
                      }));
                    })()}
                  />
                </Panel>
              </div>
            )}

            {/* Sub-view 4: Dias / Fechamentos */}
            {subTab === "days" &&
              role === "admin" &&
              report.settlement &&
              (() => {
                const autoClosedCount = sortedDays.filter(
                  (day) =>
                    day.status === "closed" && day.closureType === "automatic",
                ).length;

                return (
                  <Panel className="grid gap-4 !p-4 sm:!p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="m-0 text-sm font-bold text-[var(--dc-text)] sm:text-base">
                          Fechamentos do período
                        </h2>
                        <p className="m-0 text-xs text-[var(--dc-text-muted)]">
                          Fechados: {report.settlement.closedDaysCount}
                          {autoClosedCount > 0
                            ? ` (${autoClosedCount} automático${autoClosedCount === 1 ? "" : "s"})`
                            : ""}{" "}
                          · Abertos: {report.settlement.openDaysCount}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-[var(--dc-text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <i
                            className="h-2.5 w-2.5 rounded-sm"
                            style={{ backgroundColor: "var(--dc-chart-revenue)" }}
                          />
                          Fechado
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <i className="h-2.5 w-2.5 rounded-sm border border-dashed border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)]" />
                          Automático
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <i
                            className="h-2.5 w-2.5 rounded-sm"
                            style={{ backgroundColor: "var(--dc-chart-tip)" }}
                          />
                          Aberto
                        </span>
                      </div>
                    </div>

                    {sortedDays.length === 0 ? (
                      <p className="m-0 text-xs text-[var(--dc-text-muted)]">
                        Nenhum dia com movimentação neste período.
                      </p>
                    ) : (
                      <>
                        <div className="grid grid-cols-5 gap-2 sm:grid-cols-7 lg:grid-cols-10">
                          {sortedDays.map((day) => {
                            const isClosed = day.status === "closed";
                            const isAuto =
                              isClosed && day.closureType === "automatic";
                            const isSelected = activeDay?.date === day.date;
                            return (
                              <button
                                className={`flex h-11 flex-col items-center justify-center rounded-xl border text-xs font-bold tabular-nums transition ${
                                  isClosed
                                    ? isAuto
                                      ? "border-dashed border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]"
                                      : "border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]"
                                    : "border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] text-[var(--dc-warn)]"
                                } ${
                                  isSelected
                                    ? "ring-2 ring-[var(--dc-brand)] ring-offset-1 ring-offset-[var(--dc-surface)]"
                                    : ""
                                }`}
                                key={day.date}
                                onClick={() => setSelectedDayDate(day.date)}
                                type="button"
                              >
                                <span>{formatShortDay(day.date)}</span>
                                {isAuto && (
                                  <span className="text-[9px] font-semibold leading-none opacity-80">
                                    auto
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {activeDay && (
                          <div className="flex flex-col gap-3 rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-3.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <strong className="block text-sm text-[var(--dc-text)]">
                                {formatIsoDate(activeDay.date)} ·{" "}
                                {activeDay.status === "closed"
                                  ? activeDay.closureType === "automatic"
                                    ? "Fechado automaticamente"
                                    : "Caixa fechado"
                                  : "Caixa aberto"}
                              </strong>
                              <span className="tabular-nums text-[var(--dc-text-muted)]">
                                Admin:{" "}
                                <b className="text-[var(--dc-brand-text)]">
                                  <MoneyValue>
                                    {formatCurrency(activeDay.adminTotalDueCents)}
                                  </MoneyValue>
                                </b>{" "}
                                · Operadores:{" "}
                                <b className="text-[var(--dc-text)]">
                                  <MoneyValue>
                                    {formatCurrency(
                                      activeDay.dailyOperatorsTotalDueCents,
                                    )}
                                  </MoneyValue>
                                </b>
                              </span>
                            </div>
                            <Button
                              className="!min-h-9 h-9 inline-flex items-center justify-center gap-1.5 px-3.5 text-xs"
                              onClick={() =>
                                navigate(
                                  `${basePath}/gestao/diario?date=${activeDay.date}`,
                                )
                              }
                              type="button"
                            >
                              <span>Abrir no Diário</span>
                              <ArrowRight size={14} />
                            </Button>
                          </div>
                        )}
                      </>
                    )}

                    {report.settlement.unidentifiedServiceCount > 0 && (
                      <div className="rounded-xl border border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] p-3 text-xs text-[var(--dc-warn)]">
                        <strong>
                          Atendimentos sem autor identificado no período:
                        </strong>{" "}
                        {report.settlement.unidentifiedServiceCount} atendimento(s) —{" "}
                        <MoneyValue>
                          {formatCurrency(
                            report.settlement.unidentifiedServicesCents,
                          )}
                        </MoneyValue>
                      </div>
                    )}
                  </Panel>
                );
              })()}
          </div>

          <PeriodicPrintReport
            period={period}
            report={report}
            reportEndDate={reportEndDate ?? report.endDate}
          />
        </>
      )}
    </div>
  );
}
