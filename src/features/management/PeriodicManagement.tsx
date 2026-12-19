import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Printer,
  RefreshCw,
  ShoppingBag,
  Tag,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getPeriodicReport } from "../../api/dailyCheckoutApi";
import { queryKeys, useQueryScope } from "../../api/queryClient";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/authContext";
import {
  useManagementLoadingSync,
  useManagementRefreshToken,
} from "./managementContext";
import type { Period, PeriodicReport } from "../../api/types";
import { ReportList } from "../../components/reports/ReportList";
import { SummaryList } from "../../components/reports/SummaryList";
import { UserReportGroups } from "../../components/reports/UserReportGroups";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { LoadingMessage } from "../../components/ui/LoadingMessage";
import { MetricCard } from "../../components/ui/MetricCard";
import { Panel } from "../../components/ui/Panel";
import { getApiErrorMessage } from "../../lib/errors";
import {
  formatCurrency,
  addDaysToIsoDate,
  formatIsoDate,
  getCurrentMonth,
  getToday,
  monthOptions,
  paymentMethodLabel,
  periodOptions,
  productCategoryLabel,
} from "../../lib/formatters";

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
              {operatorsTipsCents > 0
                ? ` · Gorjetas: + ${formatCurrency(operatorsTipsCents)}`
                : ""}
              {(report.dailyOperatorsExpense.packCommissionCents ?? 0) > 0
                ? ` · Comissão pacotes: + ${formatCurrency(report.dailyOperatorsExpense.packCommissionCents ?? 0)}`
                : ""}
              {(report.dailyOperatorsExpense.loyaltyCommissionCents ?? 0) > 0
                ? ` · Comissão fidelidade: + ${formatCurrency(report.dailyOperatorsExpense.loyaltyCommissionCents ?? 0)}`
                : ""}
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
        <p className="print-warning">
          Comissão de operadores (50%): valor flexível em atualização diária
          conforme novos atendimentos são registrados até o fechamento do
          período.
        </p>
        {report.dailyOperatorsExpense.operators.length > 0 && (
          <>
            <h3>Detalhamento da comissão por operador</h3>
            <table className="print-table">
              <thead>
                <tr>
                  <th>Operador</th>
                  <th>Serviços</th>
                  <th>
                    {operatorsTipsCents > 0 ? "Bruto serviços" : "Bruto gerado"}
                  </th>
                  {operatorsTipsCents > 0 && <th>Gorjetas</th>}
                  <th>
                    {operatorsTipsCents > 0
                      ? "Comissão / Despesa (50% + gorjetas)"
                      : "Comissão / Despesa (50%)"}
                  </th>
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
            {(report.users ?? []).map((user) => {
              const userTipsCents = user.tipsCents ?? 0;
              const userServicesCents =
                user.grossServicesCents ??
                user.grossRevenueCents - userTipsCents;
              return (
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
                  <td>
                    {formatCurrency(user.grossRevenueCents)}
                    {userTipsCents > 0
                      ? ` (Serviços: ${formatCurrency(userServicesCents)} · Gorjetas: + ${formatCurrency(userTipsCents)})`
                      : ""}
                  </td>
                  <td>
                    {user.services
                      .map(
                        (service) =>
                          `${service.serviceName} (${service.quantity} — ${formatCurrency(service.totalCents)})`,
                      )
                      .join("; ") || "Nenhum"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {report.settlement && (
        <section className="print-section">
          <h2>Dias do período</h2>
          <p>
            Dias fechados: {report.settlement.closedDaysCount} · Dias abertos:{" "}
            {report.settlement.openDaysCount}
            {(report.settlement.productSalesCents ?? 0) > 0
              ? ` · Produtos no período (100% barbearia): ${formatCurrency(report.settlement.productSalesCents ?? 0)}`
              : ""}
          </p>
          {report.settlement.unidentifiedServiceCount > 0 && (
            <p className="print-warning">
              Atendimentos sem autor identificado:{" "}
              {report.settlement.unidentifiedServiceCount} atendimento(s) —{" "}
              {formatCurrency(report.settlement.unidentifiedServicesCents)}
            </p>
          )}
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
                  <td>{day.status === "closed" ? "Fechado" : "Aberto"}</td>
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
  const [period, setPeriod] = useState<Period>("month");
  const currentMonth = getCurrentMonth();
  const currentYear = currentMonth.slice(0, 4);
  const currentMonthNumber = currentMonth.slice(5, 7);
  const [referenceMonthNumber, setReferenceMonthNumber] =
    useState(currentMonthNumber);
  const [referenceYear, setReferenceYear] = useState(currentYear);
  const [referenceDate, setReferenceDate] = useState(getToday);
  const [errorDismissed, setErrorDismissed] = useState(false);
  const [daysExpanded, setDaysExpanded] = useState(false);

  const requestDate =
    period === "week"
      ? referenceDate
      : `${referenceYear}-${referenceMonthNumber}-01`;
  const requestKey = `${scope}|${period}|${requestDate}|${refreshToken}`;

  const periodicQuery = useQuery({
    queryKey: queryKeys.periodicReport(scope, period, requestDate),
    queryFn: () => getPeriodicReport(period, requestDate),
    staleTime: 60_000,
  });

  const lastRefreshTokenRef = useRef(refreshToken);
  useEffect(() => {
    if (lastRefreshTokenRef.current === refreshToken) {
      return;
    }
    lastRefreshTokenRef.current = refreshToken;
    void periodicQuery.refetch();
  }, [periodicQuery, refreshToken]);

  const report = periodicQuery.data ?? null;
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

  useManagementLoadingSync(periodicQuery.isFetching);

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
    setPeriod(value);
    if (value === "week") {
      setReferenceDate(getToday());
    } else {
      setReferenceMonthNumber((month) => periodStartMonth(value, month));
    }
  }

  function changeReferenceMonth(value: string) {
    if (!value) {
      return;
    }

    setErrorDismissed(false);
    const [year, month] = value.split("-");
    if (year && month) {
      setReferenceYear(year);
      setReferenceMonthNumber(month);
    }
  }

  const inputClass =
    "min-h-11 rounded-[0.55rem] border border-[#c8d6ca] bg-white px-3 py-2 font-normal text-[#23372a] focus-visible:outline-2 focus-visible:outline-[#2f6840]";
  const controlHeightClass = "h-[42px] !min-h-0";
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
    if (referenceMonthIndex === null) {
      return;
    }

    const targetMonthIndex = referenceMonthIndex + direction;
    if (
      targetMonthIndex < minimumMonthIndex ||
      targetMonthIndex > currentMonthIndex
    ) {
      return;
    }

    const year = Math.floor(targetMonthIndex / 12).toString();
    const month = String((targetMonthIndex % 12) + 1).padStart(2, "0");
    changeReferenceMonth(`${year}-${month}`);
  }

  function changeReferenceMonthParts(year: string, month: string) {
    changeReferenceMonth(`${year}-${month}`);
  }

  function changeReferenceYear(year: string) {
    if (year) {
      changeReferenceMonth(`${year}-${referenceMonthNumber}`);
    }
  }

  function changeReferenceDate(value: string) {
    if (!value) {
      return;
    }
    setErrorDismissed(false);
    setReferenceDate(value);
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
  const navigationButtonClass = `${inputClass} ${controlHeightClass} flex items-center justify-center bg-[#f5f7f4] px-3 text-[#2f6840] transition hover:border-[#4a7957] hover:bg-[#e8f2ea] disabled:cursor-not-allowed disabled:opacity-45`;

  function getWeekStart(date: string): string {
    const [year, month, day] = date.split("-").map(Number);
    const value = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = value.getUTCDay();
    const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    value.setUTCDate(value.getUTCDate() - daysFromMonday);
    return value.toISOString().slice(0, 10);
  }
  return (
    <div className="grid gap-4 rounded-2xl border border-[#dce5dd] bg-white p-5 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/5%)]">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
            Análise financeira
          </p>
          <h2 className="m-0 text-base">Relatório periódico</h2>
        </div>
        <BarChart3 className="text-[#4a7957]" size={24} />
      </div>
      <div className="grid gap-3.5">
        <label className="grid gap-1.5 text-sm font-bold text-[#34443a]">
          Período
          <select
            className={inputClass}
            onChange={(event) => changePeriod(event.target.value as Period)}
            value={period}
          >
            {periodOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <div
          className={`grid gap-3 ${
            period === "week"
              ? ""
              : "sm:grid-cols-[minmax(0,1fr)_8rem] sm:items-end"
          }`}
        >
          <div className="grid min-w-0 gap-1.5 text-sm font-bold text-[#34443a]">
            <span>
              {period === "year"
                ? "Ano de referência"
                : period === "week"
                  ? "Semana selecionada"
                  : "Referência"}
            </span>
            {period === "week" ? (
              <div className="grid min-w-0 gap-2 sm:grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] sm:items-end">
                <div className="order-1 grid min-w-0 grid-cols-1 gap-2 min-[24rem]:grid-cols-2 sm:col-start-2 sm:row-start-1">
                  <label className="grid min-w-0 gap-1 text-xs font-bold text-[#617067]">
                    Início
                    <input
                      aria-label="Início da semana selecionada"
                      className={`${inputClass} ${controlHeightClass} min-w-0 w-full`}
                      readOnly
                      tabIndex={-1}
                      type="date"
                      value={displayedWeekStart}
                    />
                  </label>
                  <label className="grid min-w-0 gap-1 text-xs font-bold text-[#617067]">
                    Fim
                    <input
                      aria-label="Fim da semana selecionada"
                      className={`${inputClass} ${controlHeightClass} min-w-0 w-full`}
                      readOnly
                      tabIndex={-1}
                      type="date"
                      value={displayedWeekEnd}
                    />
                  </label>
                </div>
                <button
                  aria-label="Semana anterior"
                  className={`${navigationButtonClass} order-2 w-full min-w-0 sm:col-start-1 sm:row-start-1 sm:w-11 sm:min-w-11`}
                  disabled={referenceDate <= "2000-01-01"}
                  onClick={() =>
                    changeReferenceDate(addDaysToIsoDate(referenceDate, -7))
                  }
                  title="Semana anterior"
                  type="button"
                >
                  <ChevronLeft aria-hidden="true" size={18} />
                </button>
                <button
                  aria-label="Próxima semana"
                  className={`${navigationButtonClass} order-3 w-full min-w-0 sm:col-start-3 sm:row-start-1 sm:w-11 sm:min-w-11`}
                  disabled={referenceDate >= getToday()}
                  onClick={() =>
                    changeReferenceDate(addDaysToIsoDate(referenceDate, 7))
                  }
                  title="Próxima semana"
                  type="button"
                >
                  <ChevronRight aria-hidden="true" size={18} />
                </button>
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-1.5">
                <button
                  aria-label={
                    period === "year" ? "Ano anterior" : "Período anterior"
                  }
                  className={`${navigationButtonClass} !w-11 !min-w-11 shrink-0`}
                  disabled={
                    period === "year"
                      ? referenceYear <= "2000"
                      : referenceMonthIndex === null ||
                        referenceMonthIndex <= minimumMonthIndex
                  }
                  onClick={() =>
                    period === "year"
                      ? changeReferenceYear(String(Number(referenceYear) - 1))
                      : navigateReferenceMonth(period === "month" ? -1 : -3)
                  }
                  title={
                    period === "year" ? "Ano anterior" : "Período anterior"
                  }
                  type="button"
                >
                  <ChevronLeft aria-hidden="true" size={18} />
                </button>
                {period !== "year" && (
                  <select
                    aria-label="Referência do período"
                    className={`${inputClass} ${controlHeightClass} min-w-0 flex-1 cursor-pointer`}
                    onChange={(event) =>
                      changeReferenceMonthParts(
                        referenceYear,
                        event.target.value,
                      )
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
                {period === "year" && (
                  <input
                    aria-label="Ano de referência"
                    className={`${inputClass} ${controlHeightClass} min-w-0 flex-1`}
                    inputMode="numeric"
                    max={currentYear}
                    min="2000"
                    onChange={(event) =>
                      changeReferenceYear(event.target.value)
                    }
                    type="number"
                    value={referenceYear}
                  />
                )}
                <button
                  aria-label={
                    period === "year" ? "Próximo ano" : "Próximo período"
                  }
                  className={`${navigationButtonClass} !w-11 !min-w-11 shrink-0`}
                  disabled={
                    period === "year"
                      ? referenceYear >= currentYear
                      : referenceMonthIndex === null ||
                        referenceMonthIndex >= currentMonthIndex
                  }
                  onClick={() =>
                    period === "year"
                      ? changeReferenceYear(String(Number(referenceYear) + 1))
                      : navigateReferenceMonth(period === "month" ? 1 : 3)
                  }
                  title={period === "year" ? "Próximo ano" : "Próximo período"}
                  type="button"
                >
                  <ChevronRight aria-hidden="true" size={18} />
                </button>
              </div>
            )}
          </div>
          {period !== "year" && period !== "week" && (
            <label className="grid gap-1.5 text-sm font-bold text-[#34443a]">
              Ano
              <input
                aria-label="Ano inicial"
                className={`${inputClass} ${controlHeightClass}`}
                inputMode="numeric"
                max={currentYear}
                min="2000"
                onChange={(event) => changeReferenceYear(event.target.value)}
                type="number"
                value={referenceYear}
              />
            </label>
          )}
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
            className="periodic-screen-area motion-content grid gap-4"
            key={`${period}-${referenceMonth}`}
          >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm text-[#617067]">
              {period === "week" ? "Semana" : "Período"}:{" "}
              {formatIsoDate(report.startDate)} a{" "}
              {formatIsoDate(reportEndDate ?? report.endDate)}
            </p>
            <button
              className="no-print inline-flex min-h-10 items-center justify-center gap-2 rounded-[0.7rem] border border-[#dce5dd] bg-[#f5f7f4] px-3 py-2 text-sm font-bold text-[#2f6840] transition hover:border-[#4a7957] hover:bg-[#e8f2ea] focus-visible:outline-2 focus-visible:outline-[#2f6840] focus-visible:outline-offset-2"
              onClick={() => window.print()}
              type="button"
            >
              <Printer aria-hidden="true" size={17} />
              Imprimir relatório
            </button>
          </div>
          <div className="motion-stagger grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-3">
            <MetricCard
              detail={
                (report.tipsCents ?? 0) > 0 ||
                (report.packSalesCents ?? 0) > 0
                  ? [
                      (report.packSalesCents ?? 0) > 0
                        ? `Pacotes: ${formatCurrency(report.packSalesCents ?? 0)} (${report.packSalesCount ?? 0} vend.)`
                        : null,
                      (report.tipsCents ?? 0) > 0
                        ? `Gorjetas: + ${formatCurrency(report.tipsCents)}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : undefined
              }
              label="Receita bruta"
              value={formatCurrency(report.grossRevenueCents)}
            />
            <MetricCard
              detail={`${report.serviceCount} ${report.serviceCount === 1 ? "atendimento" : "atendimentos"}`}
              label="Faturamento de serviços"
              value={formatCurrency(report.grossServicesCents)}
            />
            <MetricCard
              detail={`${report.productUnitsCount ?? 0} un. · ${report.productSalesCount ?? 0} ${(report.productSalesCount ?? 0) === 1 ? "venda" : "vendas"}`}
              label="Faturamento de produtos"
              value={formatCurrency(report.grossProductsCents ?? 0)}
            />
          </div>
          <div className="motion-stagger grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <MetricCard
              label="Total de despesas"
              value={formatCurrency(report.totalExpensesCents)}
            />
            <MetricCard
              label="Lucro / Resultado líquido"
              value={formatCurrency(report.netRevenueCents)}
            />
          </div>
          <Panel className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
                  Receita de produtos
                </p>
                <h2 className="m-0 text-base">
                  Resumo de produtos no período
                </h2>
              </div>
              <span className="rounded-full border border-[#dce5dd] bg-[#f5f7f4] px-3 py-1 text-xs font-bold text-[#2f6840]">
                {report.productUnitsCount ?? 0} un. ·{" "}
                {formatCurrency(report.grossProductsCents ?? 0)}
              </span>
            </div>
            <div className="grid min-w-0 gap-3.5 sm:grid-cols-2 sm:gap-4">
              <ReportList
                emptyMessage="Nenhum produto vendido neste período."
                icon={<Tag aria-hidden="true" size={15} />}
                items={(report.productsByCategory ?? []).map((item) => ({
                  label: productCategoryLabel(item.category),
                  detail: `${item.unitsCount} un. · ${item.saleCount} ${item.saleCount === 1 ? "venda" : "vendas"}`,
                  value: formatCurrency(item.totalCents),
                }))}
                title="Por categoria"
                variant="inset"
              />
              <ReportList
                emptyMessage="Nenhum produto vendido neste período."
                icon={<ShoppingBag aria-hidden="true" size={15} />}
                items={(report.products ?? []).map((item) => ({
                  label: item.productName,
                  detail: `${productCategoryLabel(item.category)} · ${item.unitsCount} un. (${item.saleCount} ${item.saleCount === 1 ? "venda" : "vendas"})`,
                  value: formatCurrency(item.totalCents),
                }))}
                title="Por produto"
                variant="inset"
              />
            </div>
          </Panel>
          <Panel className="grid gap-4">
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
                Composição das despesas
              </p>
              <h2 className="m-0 text-base">
                Despesas lançadas vs. comissão de operadores
              </h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid content-start gap-2 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.06em] text-[#617067]">
                    Despesas lançadas (Contas/Fixas)
                  </span>
                  <span className="rounded-full border border-[#dce5dd] bg-white px-2.5 py-0.5 text-xs font-bold text-[#34443a]">
                    {report.expenseCount}{" "}
                    {report.expenseCount === 1 ? "lançamento" : "lançamentos"}
                  </span>
                </div>
                <strong className="text-xl text-[#a83e3e] sm:text-2xl">
                  {formatCurrency(report.expensesCents)}
                </strong>
                <p className="m-0 text-xs text-[#617067]">
                  Contas, boletos, insumos e demais despesas manuais com
                  vencimento neste período.
                </p>
              </div>
              <div className="grid content-start gap-2 rounded-xl border border-[#ead9a6] bg-[#fffdf6] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-[0.06em] text-[#805d12]">
                    {(report.dailyOperatorsExpense.tipsCents ?? 0) > 0
                      ? "Despesa variável — Comissão operadores (50% + gorjetas)"
                      : "Despesa variável — Comissão operadores (50%)"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fff4d6] px-2.5 py-0.5 text-xs font-bold text-[#805d12]">
                    <RefreshCw aria-hidden="true" size={12} />
                    Valor flexível · Atualização diária
                  </span>
                </div>
                <strong className="text-xl text-[#805d12] sm:text-2xl">
                  {formatCurrency(report.dailyOperatorsExpenseCents)}
                </strong>
                <p className="m-0 text-xs text-[#617067]">
                  {report.dailyOperatorsExpense.serviceCount}{" "}
                  {report.dailyOperatorsExpense.serviceCount === 1
                    ? "atendimento"
                    : "atendimentos"}{" "}
                  de operadores ·{" "}
                  {(report.dailyOperatorsExpense.tipsCents ?? 0) > 0 ? (
                    <>
                      Serviços:{" "}
                      {formatCurrency(
                        report.dailyOperatorsExpense.grossServicesCents,
                      )}{" "}
                      · Gorjetas:{" "}
                      <strong className="text-[#2f6840]">
                        +{" "}
                        {formatCurrency(report.dailyOperatorsExpense.tipsCents)}
                      </strong>
                    </>
                  ) : (
                    <>
                      Bruto gerado:{" "}
                      {formatCurrency(
                        report.dailyOperatorsExpense.grossServicesCents,
                      )}
                    </>
                  )}
                  {Boolean(
                    (report.dailyOperatorsExpense.packCommissionCents ?? 0) > 0,
                  ) && (
                    <span className="mt-1 block font-semibold text-[#805d12]">
                      Inclui comissão de pacotes:{" "}
                      {formatCurrency(
                        report.dailyOperatorsExpense.packCommissionCents ?? 0,
                      )}{" "}
                      (
                      {report.dailyOperatorsExpense.packCutsCount ?? 0}{" "}
                      {(report.dailyOperatorsExpense.packCutsCount ?? 0) === 1
                        ? "corte"
                        : "cortes"}
                      )
                    </span>
                  )}
                  {Boolean(
                    (report.dailyOperatorsExpense.loyaltyCommissionCents ?? 0) >
                      0,
                  ) && (
                    <span className="mt-1 block font-semibold text-[#805d12]">
                      Inclui comissão fidelidade:{" "}
                      {formatCurrency(
                        report.dailyOperatorsExpense.loyaltyCommissionCents ??
                          0,
                      )}{" "}
                      (
                      {report.dailyOperatorsExpense.loyaltyCutsCount ?? 0}{" "}
                      {(report.dailyOperatorsExpense.loyaltyCutsCount ?? 0) === 1
                        ? "corte"
                        : "cortes"}
                      )
                    </span>
                  )}
                </p>
                <p className="m-0 rounded-lg border border-[#ead9a6] bg-[#fff9e8] px-2.5 py-2 text-xs text-[#805d12]">
                  Valor flexível em atualização diária conforme novos
                  atendimentos são registrados pelos operadores até o fechamento
                  do período.
                </p>
              </div>
            </div>
            {report.dailyOperatorsExpense.operators.length > 0 && (
              <div className="grid gap-2.5 border-t border-[#e8eee9] pt-3">
                <h3 className="m-0 text-sm font-bold text-[#34443a]">
                  Comissão por operador (despesa variável)
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {report.dailyOperatorsExpense.operators.map((operator) => {
                    const operatorTipsCents = operator.tipsCents ?? 0;
                    return (
                      <div
                        className="grid gap-1.5 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] p-3.5"
                        key={operator.userId}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-[#23372a]">
                            {operator.userName}
                          </strong>
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#617067]">
                            {operator.serviceCount}{" "}
                            {operator.serviceCount === 1
                              ? "serviço"
                              : "serviços"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#617067]">
                          <span>
                            {operatorTipsCents > 0
                              ? "Serviços:"
                              : "Bruto gerado:"}{" "}
                            <strong className="text-[#34443a]">
                              {formatCurrency(operator.grossServicesCents)}
                            </strong>
                          </span>
                          {operatorTipsCents > 0 && (
                            <span>
                              Gorjetas (100% op.):{" "}
                              <strong className="text-[#2f6840]">
                                + {formatCurrency(operatorTipsCents)}
                              </strong>
                            </span>
                          )}
                          <span>
                            Admin (50%):{" "}
                            <strong className="text-[#2f6840]">
                              {formatCurrency(operator.adminShareCents)}
                            </strong>
                          </span>
                          {Boolean(
                            (operator.packCommissionCents ?? 0) > 0,
                          ) && (
                            <span className="font-semibold text-[#2f6840]">
                              Comissão pacotes:{" "}
                              {formatCurrency(
                                operator.packCommissionCents ?? 0,
                              )}{" "}
                              ({operator.packCutsCount ?? 0}{" "}
                              {operator.packCutsCount === 1 ? "corte" : "cortes"}
                              )
                            </span>
                          )}
                          {Boolean(
                            (operator.loyaltyCommissionCents ?? 0) > 0,
                          ) && (
                            <span className="font-semibold text-[#805d12]">
                              Comissão fidelidade:{" "}
                              {formatCurrency(
                                operator.loyaltyCommissionCents ?? 0,
                              )}{" "}
                              ({operator.loyaltyCutsCount ?? 0}{" "}
                              {operator.loyaltyCutsCount === 1
                                ? "corte"
                                : "cortes"}
                              )
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 border-t border-[#e8eee9] pt-2 text-sm">
                          <span className="font-bold text-[#34443a]">
                            {operatorTipsCents > 0
                              ? "Comissão / Despesa (50% + gorjetas)"
                              : "Comissão / Despesa (50%)"}
                          </span>
                          <b className="text-[#a83e3e]">
                            {formatCurrency(operator.expenseCents)}
                          </b>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="grid gap-2.5 border-t border-[#e8eee9] pt-3 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-lg bg-[#f5f7f4] px-3.5 py-2.5 text-sm">
                <span className="font-bold text-[#34443a]">
                  Total de despesas
                </span>
                <b className="text-base text-[#a83e3e]">
                  {formatCurrency(report.totalExpensesCents)}
                </b>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg bg-[#e8f2ea] px-3.5 py-2.5 text-sm">
                <span className="font-bold text-[#245c35]">
                  Lucro / Resultado líquido
                </span>
                <b className="text-base text-[#2f6840]">
                  {formatCurrency(report.netRevenueCents)}
                </b>
              </div>
            </div>
          </Panel>
          <div>
            <h2 className="mb-4 text-base">Despesas por forma de pagamento</h2>
            <SummaryList
              emptyMessage="Nenhuma despesa registrada neste período."
              items={report.expensesByPaymentMethod.map((payment) => ({
                label: paymentMethodLabel(payment.paymentMethod),
                detail: `${payment.quantity} despesa(s)`,
                value: formatCurrency(payment.totalCents),
              }))}
            />
          </div>
          <UserReportGroups users={report.users ?? []} />
          {role === "admin" && report.settlement && (
            <Panel className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
                    Histórico diário
                  </p>
                  <h2 className="m-0 text-base">Dias do período</h2>
                </div>
                <span className="text-xs font-bold text-[#617067]">
                  Fechados: {report.settlement.closedDaysCount} · Abertos:{" "}
                  {report.settlement.openDaysCount}
                </span>
              </div>
              {report.settlement.openDaysCount > 0 &&
                report.settlement.closedDaysCount > 0 && (
                  <p className="m-0 rounded-lg bg-[#fff9e8] p-3 text-sm text-[#805d12]">
                    Este período combina fechamentos registrados com apurações
                    de dias ainda abertos.
                  </p>
                )}
              {Boolean(
                (report.settlement.productSalesCents ?? 0) > 0 ||
                  (report.settlement.packSalesCents ?? 0) > 0 ||
                  (report.settlement.packCommissionDeductionCents ?? 0) > 0 ||
                  (report.settlement.loyaltyCommissionDeductionCents ?? 0) > 0,
              ) && (
                <div className="grid gap-1.5 rounded-lg border border-[#dce5dd] bg-[#f5f7f4] p-3 text-xs">
                  {Boolean((report.settlement.productSalesCents ?? 0) > 0) && (
                    <div className="flex items-center justify-between text-[#2f6840]">
                      <span className="font-medium">
                        Produtos vendidos no período (100% barbearia):
                      </span>
                      <strong>
                        {formatCurrency(
                          report.settlement.productSalesCents ?? 0,
                        )}
                      </strong>
                    </div>
                  )}
                  {Boolean((report.settlement.packSalesCents ?? 0) > 0) && (
                    <div className="flex items-center justify-between text-[#2f6840]">
                      <span className="font-medium">
                        Pacotes vendidos no período:
                      </span>
                      <strong>
                        {formatCurrency(report.settlement.packSalesCents ?? 0)}
                      </strong>
                    </div>
                  )}
                  {Boolean(
                    (report.settlement.packCommissionDeductionCents ?? 0) > 0,
                  ) && (
                    <div className="flex items-center justify-between text-[#8b3d32]">
                      <span className="font-semibold">
                        Dedução de comissão de pacotes (operadores):
                      </span>
                      <strong>
                        -{" "}
                        {formatCurrency(
                          report.settlement.packCommissionDeductionCents ?? 0,
                        )}
                      </strong>
                    </div>
                  )}
                  {Boolean(
                    (report.settlement.loyaltyCommissionDeductionCents ?? 0) >
                      0,
                  ) && (
                    <div className="flex items-center justify-between text-[#8b3d32]">
                      <span className="font-semibold">
                        Comissão Fidelidade (operadores):
                      </span>
                      <strong>
                        -{" "}
                        {formatCurrency(
                          report.settlement.loyaltyCommissionDeductionCents ??
                            0,
                        )}
                      </strong>
                    </div>
                  )}
                </div>
              )}
              {report.settlement.unidentifiedServiceCount > 0 && (
                <div className="rounded-lg border border-[#ead9a6] bg-[#fff9e8] p-3 text-sm text-[#805d12]">
                  <strong>
                    Atendimentos sem autor identificado no período
                  </strong>
                  <p className="m-0 mt-1">
                    {report.settlement.unidentifiedServiceCount} atendimento(s)
                    {" — "}
                    {formatCurrency(
                      report.settlement.unidentifiedServicesCents,
                    )}
                  </p>
                </div>
              )}
              <div className="grid gap-2">
                <button
                  aria-controls="period-settlement-days"
                  aria-expanded={daysExpanded}
                  className="no-print flex min-h-11 items-center justify-between gap-3 rounded-lg border border-[#dce5dd] bg-[#f5f7f4] px-3 text-left text-sm font-bold text-[#34443a] transition hover:border-[#4a7957] hover:bg-[#e8f2ea] focus-visible:outline-2 focus-visible:outline-[#2f6840] focus-visible:outline-offset-2"
                  onClick={() => setDaysExpanded((expanded) => !expanded)}
                  type="button"
                >
                  <span>Dias do período ({report.settlement.days.length})</span>
                  {daysExpanded ? (
                    <ChevronUp aria-hidden="true" size={18} />
                  ) : (
                    <ChevronDown aria-hidden="true" size={18} />
                  )}
                </button>
                <div
                  className="motion-expand"
                  data-expanded={daysExpanded}
                  id="period-settlement-days"
                >
                  <div className="grid gap-2">
                    {report.settlement.days.map((day) => (
                      <div
                        className="grid gap-1 rounded-lg border border-[#dce5dd] bg-[#f5f7f4] p-3 sm:grid-cols-[1fr_auto_auto]"
                        key={day.date}
                      >
                        <strong>{formatIsoDate(day.date)}</strong>
                        <span className="text-sm text-[#617067]">
                          {day.status === "closed" ? "Fechado" : "Aberto"}
                        </span>
                        <span className="text-sm font-bold text-[#2f6840]">
                          Admin {formatCurrency(day.adminTotalDueCents)} ·
                          Operadores{" "}
                          {formatCurrency(day.dailyOperatorsTotalDueCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Panel>
          )}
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
