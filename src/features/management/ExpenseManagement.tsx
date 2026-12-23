import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "../../api/client";
import {
  getPeriodicReport,
  listExpensesByMonth,
  setExpensePaid,
} from "../../api/dailyCheckoutApi";
import { queryClient, queryKeys, useQueryScope } from "../../api/queryClient";
import type { Expense, ExpensePaymentMethod } from "../../api/types";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { LoadingMessage } from "../../components/ui/LoadingMessage";
import { getApiErrorMessage } from "../../lib/errors";
import {
  expensePaymentOptions,
  formatCurrency,
  formatDate,
  formatIsoDate,
  getCurrentMonth,
  getToday,
  monthOptions,
  paymentMethodLabel,
} from "../../lib/formatters";
import { useMotionPreference } from "../../ui/motion";
import { MoneyValue, useManagementPrivacy } from "../../ui/privacy";
import { ExpenseFormModal } from "./ExpenseFormModal";
import {
  useManagementLoadingSync,
  useManagementRefreshToken,
} from "./managementContext";

type ExpenseStatusFilter = "all" | "pending" | "paid";

const categoryPalette = [
  "var(--dc-chart-pack)",
  "var(--dc-chart-revenue)",
  "var(--dc-chart-tip)",
  "var(--dc-chart-product)",
  "var(--dc-chart-expense)",
  "var(--dc-text-muted)",
];

function getDaysDiff(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.slice(0, 10).split("-").map(Number);
  const [y2, m2, d2] = toIso.slice(0, 10).split("-").map(Number);
  return Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000,
  );
}

const fieldClass =
  "h-10 w-full rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] px-3 text-sm font-normal text-[var(--dc-text)] focus-visible:outline-2 focus-visible:outline-[var(--dc-brand)]";

export function ExpenseManagement({
  refreshToken: propRefreshToken,
}: {
  refreshToken?: number;
}) {
  const outletRefreshToken = useManagementRefreshToken();
  const refreshToken = propRefreshToken ?? outletRefreshToken;
  const scope = useQueryScope();
  const { animationsEnabled } = useMotionPreference();
  const { hideMonetaryValues } = useManagementPrivacy();
  const today = getToday();
  const currentMonth = getCurrentMonth();
  const currentYearNumber = Number(currentMonth.slice(0, 4));
  const maxYearNumber = currentYearNumber + 5;
  const [selectedMonthNumber, setSelectedMonthNumber] = useState(
    currentMonth.slice(5, 7),
  );
  const [selectedYear, setSelectedYear] = useState(currentMonth.slice(0, 4));
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState<ExpensePaymentMethod | "all">(
    "all",
  );
  const [statusFilter, setStatusFilter] = useState<ExpenseStatusFilter>("all");
  const [togglingExpenseId, setTogglingExpenseId] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");

  const selectedMonth =
    /^\d{4}$/.test(selectedYear) && /^\d{2}$/.test(selectedMonthNumber)
      ? `${selectedYear}-${selectedMonthNumber}`
      : "";
  const requestKey = selectedMonth || "invalid";

  const expensesQuery = useQuery({
    queryKey: queryKeys.expensesByMonth(scope, selectedMonth),
    queryFn: () => listExpensesByMonth(selectedMonth),
    enabled: Boolean(selectedMonth),
    staleTime: 60_000,
  });

  // Non-blocking context query to connect fixed expenses with monthly revenue & commissions.
  const monthReportQuery = useQuery({
    queryKey: queryKeys.periodicReport(scope, "month", `${selectedMonth}-01`),
    queryFn: () => getPeriodicReport("month", `${selectedMonth}-01`),
    enabled: Boolean(selectedMonth),
    staleTime: 60_000,
  });

  const lastRefreshTokenRef = useRef(refreshToken);
  useEffect(() => {
    if (lastRefreshTokenRef.current === refreshToken) return;
    lastRefreshTokenRef.current = refreshToken;
    if (selectedMonth) {
      void expensesQuery.refetch();
      void monthReportQuery.refetch();
    }
  }, [expensesQuery, monthReportQuery, refreshToken, selectedMonth]);

  const expenses = useMemo(
    () => (selectedMonth ? (expensesQuery.data ?? []) : []),
    [expensesQuery.data, selectedMonth],
  );
  const loading = Boolean(selectedMonth) && expensesQuery.isPending;
  const error =
    selectedMonth && expensesQuery.error
      ? expensesQuery.error instanceof ApiError &&
        expensesQuery.error.status === 403
        ? "Seu perfil não possui acesso às despesas."
        : getApiErrorMessage(
            expensesQuery.error,
            "Não foi possível carregar as despesas.",
          )
      : null;

  useEffect(() => {
    if (!error || expenses.length === 0) return;
    toast.error(error, { id: "expenses-load-error", duration: 6000 });
  }, [error, expenses.length]);

  useManagementLoadingSync(
    Boolean(selectedMonth) &&
      (expensesQuery.isFetching || monthReportQuery.isFetching),
  );

  const selectedMonthIndex =
    /^\d{4}$/.test(selectedYear) && /^\d{2}$/.test(selectedMonthNumber)
      ? Number(selectedYear) * 12 + Number(selectedMonthNumber) - 1
      : null;
  const minimumMonthIndex = 2000 * 12;
  const maximumMonthIndex = maxYearNumber * 12 + 11;
  const defaultDueDate =
    selectedMonth === currentMonth
      ? today
      : selectedMonth
        ? `${selectedMonth}-01`
        : today;

  const monthTotalCents = expenses.reduce(
    (sum, expense) => sum + expense.amountCents,
    0,
  );
  const monthRevenueCents = monthReportQuery.data?.grossRevenueCents ?? 0;
  const operatorsCommissionCents =
    monthReportQuery.data?.dailyOperatorsExpenseCents ?? 0;
  const grandExpensesCents = monthTotalCents + operatorsCommissionCents;
  const commitmentPct =
    monthRevenueCents > 0
      ? Math.min(100, (grandExpensesCents / monthRevenueCents) * 100)
      : 0;

  const categoryEntries = useMemo(() => {
    const map = new Map<string, { label: string; totalCents: number; count: number }>();
    for (const expense of expenses) {
      const label = expense.category?.trim() || "Sem categoria";
      const key = label.toLowerCase();
      const prev = map.get(key) ?? { label, totalCents: 0, count: 0 };
      prev.totalCents += expense.amountCents;
      prev.count += 1;
      map.set(key, prev);
    }
    return [...map.entries()]
      .sort((a, b) => b[1].totalCents - a[1].totalCents)
      .map(([key, value], idx) => ({
        key,
        ...value,
        color: categoryPalette[idx % categoryPalette.length],
      }));
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((expense) => {
      const catKey = (expense.category?.trim() || "Sem categoria").toLowerCase();
      if (categoryFilter !== "all" && catKey !== categoryFilter) return false;
      if (methodFilter !== "all" && expense.paymentMethod !== methodFilter) {
        return false;
      }
      if (statusFilter === "pending" && expense.paidAt) return false;
      if (statusFilter === "paid" && !expense.paidAt) return false;
      if (!q) return true;
      return `${expense.description} ${expense.notes ?? ""} ${expense.category ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [categoryFilter, expenses, methodFilter, searchQuery, statusFilter]);

  async function handleTogglePaid(expense: Expense) {
    if (!selectedMonth || togglingExpenseId === expense.id) return;

    const nextPaid = !expense.paidAt;
    const optimisticPaidAt = nextPaid ? new Date().toISOString() : null;
    const cacheKey = queryKeys.expensesByMonth(scope, selectedMonth);
    const previousList = queryClient.getQueryData<Expense[]>(cacheKey);

    setTogglingExpenseId(expense.id);
    queryClient.setQueryData<Expense[]>(cacheKey, (current) =>
      current?.map((item) =>
        item.id === expense.id ? { ...item, paidAt: optimisticPaidAt } : item,
      ),
    );

    try {
      const updated = await setExpensePaid(expense.id, nextPaid);
      queryClient.setQueryData<Expense[]>(cacheKey, (current) =>
        current?.map((item) => (item.id === expense.id ? updated : item)),
      );
      toast.success(
        nextPaid
          ? "Despesa marcada como paga."
          : "Despesa marcada como pendente.",
      );
    } catch (cause: unknown) {
      if (previousList) {
        queryClient.setQueryData<Expense[]>(cacheKey, previousList);
      }
      toast.error(
        getApiErrorMessage(cause, "Não foi possível atualizar o status da despesa."),
        { duration: 6000 },
      );
    } finally {
      setTogglingExpenseId((current) =>
        current === expense.id ? null : current,
      );
    }
  }

  function navigateMonth(direction: -1 | 1) {
    if (selectedMonthIndex === null) return;
    const targetMonthIndex = selectedMonthIndex + direction;
    if (
      targetMonthIndex < minimumMonthIndex ||
      targetMonthIndex > maximumMonthIndex
    ) {
      return;
    }
    const targetYear = Math.floor(targetMonthIndex / 12).toString();
    const targetMonthNumber = String((targetMonthIndex % 12) + 1).padStart(
      2,
      "0",
    );
    setCategoryFilter("all");
    setSelectedYear(targetYear);
    setSelectedMonthNumber(targetMonthNumber);
  }

  async function handleExpenseCreated(
    createdExpense: Expense,
    submittedDueDate: string,
  ) {
    const effectiveDueDate =
      createdExpense.dueDate?.slice(0, 10) || submittedDueDate;
    const dueMonth = effectiveDueDate.slice(0, 7);

    setIsCreateModalOpen(false);
    toast.success(
      `Despesa lançada com sucesso (vencimento em ${formatIsoDate(effectiveDueDate)}).`,
    );

    await queryClient.invalidateQueries({
      queryKey: queryKeys.expensesByMonth(scope, dueMonth),
    });

    if (dueMonth !== selectedMonth) {
      const [dueYear, dueMonthNumber] = dueMonth.split("-");
      if (dueYear && dueMonthNumber) {
        setSelectedYear(dueYear);
        setSelectedMonthNumber(dueMonthNumber);
      }
      return;
    }

    await Promise.all([expensesQuery.refetch(), monthReportQuery.refetch()]);
  }

  return (
    <div className="grid min-w-0 gap-4">
      {/* Month Stepper + Add CTA */}
      <div className="grid min-w-0 gap-3 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)] sm:flex sm:items-end sm:justify-between sm:p-4">
        <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_6.5rem]">
          <div className="grid min-w-0 gap-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--dc-text-muted)]">
              Mês de vencimento
            </span>
            <div className="flex min-w-0 items-center gap-1.5">
              <button
                aria-label="Mês anterior"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] text-[var(--dc-brand-text)] transition hover:border-[var(--dc-brand)] hover:bg-[var(--dc-brand-soft)] disabled:cursor-not-allowed disabled:opacity-40"
                disabled={
                  selectedMonthIndex === null ||
                  selectedMonthIndex <= minimumMonthIndex
                }
                onClick={() => navigateMonth(-1)}
                type="button"
              >
                <ChevronLeft aria-hidden="true" size={18} />
              </button>
              <select
                aria-label="Mês de referência"
                className={`${fieldClass} min-w-0 flex-1 cursor-pointer font-semibold`}
                onChange={(event) => {
                  setCategoryFilter("all");
                  setSelectedMonthNumber(event.target.value);
                }}
                value={selectedMonthNumber}
              >
                {monthOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <button
                aria-label="Próximo mês"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] text-[var(--dc-brand-text)] transition hover:border-[var(--dc-brand)] hover:bg-[var(--dc-brand-soft)] disabled:cursor-not-allowed disabled:opacity-40"
                disabled={
                  selectedMonthIndex === null ||
                  selectedMonthIndex >= maximumMonthIndex
                }
                onClick={() => navigateMonth(1)}
                type="button"
              >
                <ChevronRight aria-hidden="true" size={18} />
              </button>
            </div>
          </div>

          <label className="grid min-w-0 gap-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--dc-text-muted)]">
              Ano
            </span>
            <input
              aria-label="Ano"
              className={`${fieldClass} font-semibold tabular-nums`}
              inputMode="numeric"
              max={maxYearNumber}
              min="2000"
              onChange={(event) => setSelectedYear(event.target.value)}
              type="number"
              value={selectedYear}
            />
          </label>
        </div>

        <Button
          className="!min-h-10 h-10 flex w-full shrink-0 items-center justify-center gap-1.5 px-4 text-xs whitespace-nowrap sm:w-auto sm:text-sm"
          onClick={() => setIsCreateModalOpen(true)}
          type="button"
        >
          <Plus aria-hidden="true" size={16} />
          <span>Adicionar Despesa</span>
        </Button>
      </div>

      {/* Context KPI Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5">
        <div className="rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)]">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--dc-text-muted)]">
            Fixas / Lançadas
          </span>
          <strong className="mt-0.5 block truncate text-lg font-extrabold tabular-nums text-[var(--dc-danger)] sm:text-xl">
            <MoneyValue>{formatCurrency(monthTotalCents)}</MoneyValue>
          </strong>
          <span className="text-xs text-[var(--dc-text-muted)]">
            {expenses.length}{" "}
            {expenses.length === 1 ? "lançamento" : "lançamentos"}
          </span>
        </div>

        <div className="rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)]">
          <span className="text-xs font-bold uppercase tracking-wide text-[var(--dc-text-muted)]">
            Comissões
          </span>
          <strong className="mt-0.5 block truncate text-lg font-extrabold tabular-nums text-[var(--dc-warn)] sm:text-xl">
            <MoneyValue>{formatCurrency(operatorsCommissionCents)}</MoneyValue>
          </strong>
          <span className="text-xs text-[var(--dc-text-muted)]">
            Variável (operadores)
          </span>
        </div>

        <div className="col-span-2 grid gap-1.5 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)] sm:col-span-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wide text-[var(--dc-text-muted)]">
              Comprometimento
            </span>
            <strong className="tabular-nums text-[var(--dc-text)]">
              {monthRevenueCents > 0
                ? `${commitmentPct.toFixed(1).replace(".", ",")}%`
                : "—"}
            </strong>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--dc-border)]">
            <m.div
              animate={{ width: `${commitmentPct}%` }}
              initial={animationsEnabled ? { width: 0 } : false}
              style={{
                backgroundColor:
                  commitmentPct > 65
                    ? "var(--dc-chart-expense)"
                    : "var(--dc-chart-tip)",
              }}
              transition={
                animationsEnabled
                  ? { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
                  : { duration: 0 }
              }
            />
          </div>
          <span className="text-xs tabular-nums text-[var(--dc-text-muted)]">
            {monthRevenueCents > 0 ? (
              <>
                <MoneyValue>{formatCurrency(grandExpensesCents)}</MoneyValue> de{" "}
                <MoneyValue>{formatCurrency(monthRevenueCents)}</MoneyValue>
              </>
            ) : (
              "Sem receita registrada neste mês"
            )}
          </span>
        </div>
      </div>

      {loading && (
        <LoadingMessage resetKey={requestKey} variant="list">
          Carregando despesas...
        </LoadingMessage>
      )}

      {!loading && error && expenses.length === 0 && (
        <EmptyState
          action={
            <Button
              className="!min-h-10 inline-flex items-center gap-1.5 px-3.5 text-sm"
              onClick={() => void expensesQuery.refetch()}
              type="button"
              variant="secondary"
            >
              <RefreshCw size={15} />
              <span>Tentar novamente</span>
            </Button>
          }
          icon={<AlertCircle size={28} />}
          title="Não foi possível carregar as despesas"
          variant="error"
        >
          {error}
        </EmptyState>
      )}

      {!loading && !error && expenses.length === 0 && (
        <p className="m-0 rounded-2xl border border-dashed border-[var(--dc-border-strong)] bg-[var(--dc-surface)] p-6 text-center text-sm text-[var(--dc-text-muted)]">
          Nenhuma despesa com vencimento neste mês.
        </p>
      )}

      {!loading && expenses.length > 0 && (
        <>
          {/* Interactive Category Breakdown */}
          {categoryEntries.length > 0 && (
            <section className="grid gap-2.5 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)] sm:p-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <strong className="text-[var(--dc-text)]">
                  Despesas por categoria
                </strong>
                {categoryFilter !== "all" && (
                  <button
                    className="font-bold text-[var(--dc-brand-text)] hover:underline"
                    onClick={() => setCategoryFilter("all")}
                    type="button"
                  >
                    Limpar filtro
                  </button>
                )}
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--dc-border)]">
                {categoryEntries.map((entry) => {
                  const pct =
                    monthTotalCents > 0
                      ? (entry.totalCents / monthTotalCents) * 100
                      : 0;
                  const dimmed =
                    categoryFilter !== "all" && categoryFilter !== entry.key;
                  return (
                    <button
                      aria-label={`Filtrar por ${entry.label}`}
                      className={`h-full transition-opacity ${dimmed ? "opacity-30" : ""}`}
                      key={entry.key}
                      onClick={() =>
                        setCategoryFilter((current) =>
                          current === entry.key ? "all" : entry.key,
                        )
                      }
                      style={{
                        width: `${pct}%`,
                        backgroundColor: entry.color,
                      }}
                      title={
                        hideMonetaryValues
                          ? entry.label
                          : `${entry.label}: ${formatCurrency(entry.totalCents)}`
                      }
                      type="button"
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                <button
                  className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                    categoryFilter === "all"
                      ? "border-transparent bg-[var(--dc-brand)] text-white"
                      : "border-[var(--dc-border)] bg-[var(--dc-surface-muted)] text-[var(--dc-text-muted)]"
                  }`}
                  onClick={() => setCategoryFilter("all")}
                  type="button"
                >
                  Todas
                </button>
                {categoryEntries.map((entry) => {
                  const active = categoryFilter === entry.key;
                  return (
                    <button
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold transition ${
                        active
                          ? "border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]"
                          : "border-[var(--dc-border)] bg-[var(--dc-surface-muted)] text-[var(--dc-text)]"
                      }`}
                      key={entry.key}
                      onClick={() =>
                        setCategoryFilter((current) =>
                          current === entry.key ? "all" : entry.key,
                        )
                      }
                      type="button"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span>{entry.label}</span>
                      <span className="tabular-nums text-[var(--dc-text-muted)]">
                        <MoneyValue>{formatCurrency(entry.totalCents)}</MoneyValue>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Filters & List */}
          <section className="grid gap-3 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)] sm:p-4">
            <div className="grid gap-2 text-xs sm:flex sm:items-center">
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dc-text-muted)]"
                  size={15}
                />
                <input
                  aria-label="Buscar despesa"
                  className="h-9 w-full rounded-lg border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] pl-9 pr-8 text-xs text-[var(--dc-text)] focus-visible:outline-2 focus-visible:outline-[var(--dc-brand)]"
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Buscar descrição ou observação..."
                  type="search"
                  value={searchQuery}
                />
                {searchQuery && (
                  <button
                    aria-label="Limpar busca"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--dc-text-muted)]"
                    onClick={() => setSearchQuery("")}
                    type="button"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex">
                <select
                  aria-label="Filtrar por forma de pagamento"
                  className="h-9 rounded-lg border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] px-2.5 text-xs font-semibold text-[var(--dc-text)]"
                  onChange={(event) =>
                    setMethodFilter(
                      event.target.value as ExpensePaymentMethod | "all",
                    )
                  }
                  value={methodFilter}
                >
                  <option value="all">Todas formas</option>
                  {expensePaymentOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <div className="flex shrink-0 rounded-lg border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-0.5">
                  {(
                    [
                      { id: "all", label: "Todas" },
                      { id: "pending", label: "Pendentes" },
                      { id: "paid", label: "Pagas" },
                    ] as const
                  ).map((opt) => (
                    <button
                      className={`rounded-md px-2 py-1 font-semibold transition ${
                        statusFilter === opt.id
                          ? "bg-[var(--dc-surface)] text-[var(--dc-text)] shadow-sm"
                          : "text-[var(--dc-text-muted)]"
                      }`}
                      key={opt.id}
                      onClick={() => setStatusFilter(opt.id)}
                      type="button"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredExpenses.length === 0 ? (
              <p className="m-0 py-6 text-center text-xs text-[var(--dc-text-muted)]">
                Nenhuma despesa encontrada para os filtros selecionados.
              </p>
            ) : (
              <ul
                className="motion-stagger m-0 grid min-w-0 list-none gap-2.5 p-0"
                key={`${selectedMonth}-${categoryFilter}-${statusFilter}`}
              >
                {filteredExpenses.map((expense) => {
                  const isPaid = Boolean(expense.paidAt);
                  const daysUntil = getDaysDiff(today, expense.dueDate);
                  const isOverdue = !isPaid && daysUntil < 0;
                  const isDueSoon = !isPaid && daysUntil >= 0 && daysUntil <= 3;
                  const isToggling = togglingExpenseId === expense.id;
                  return (
                    <li
                      className={`grid min-w-0 gap-1.5 rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-3 text-xs transition-opacity ${
                        isPaid ? "opacity-80" : ""
                      }`}
                      key={expense.id}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-bold ${
                            isOverdue
                              ? "border-[var(--dc-danger-border)] bg-[var(--dc-danger-soft)] text-[var(--dc-danger)]"
                              : isDueSoon
                                ? "border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] text-[var(--dc-warn)]"
                                : "border-[var(--dc-border-strong)] bg-[var(--dc-surface)] text-[var(--dc-text-secondary)]"
                          }`}
                        >
                          <CalendarClock aria-hidden="true" size={12} />
                          <span>
                            {formatIsoDate(expense.dueDate)}
                            {isOverdue
                              ? " · Vencida"
                              : !isPaid && daysUntil === 0
                                ? " · Hoje"
                                : !isPaid && daysUntil > 0 && daysUntil <= 3
                                  ? ` · Em ${daysUntil}d`
                                  : ""}
                          </span>
                        </span>
                        <strong
                          className={`shrink-0 whitespace-nowrap text-sm font-extrabold tabular-nums ${
                            isPaid
                              ? "text-[var(--dc-text-muted)] line-through"
                              : "text-[var(--dc-danger)]"
                          }`}
                        >
                          <MoneyValue>{formatCurrency(expense.amountCents)}</MoneyValue>
                        </strong>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="break-words text-sm text-[var(--dc-text)]">
                          {expense.description}
                        </strong>
                        {expense.category && (
                          <span className="rounded-md border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] px-2 py-0.5 font-bold text-[var(--dc-brand-text)]">
                            {expense.category}
                          </span>
                        )}
                      </div>
                      <div className="flex min-w-0 items-center justify-between gap-2 pt-0.5">
                        <small className="min-w-0 truncate text-xs text-[var(--dc-text-muted)]">
                          {paymentMethodLabel(expense.paymentMethod)} · Lançado em{" "}
                          {formatDate(expense.createdAt)}
                        </small>
                        <button
                          aria-label={
                            isPaid
                              ? "Despesa paga. Clique para marcar como pendente"
                              : "Despesa pendente. Clique para marcar como paga"
                          }
                          aria-pressed={isPaid}
                          className={`inline-flex min-w-[5.1rem] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold whitespace-nowrap transition disabled:cursor-wait disabled:opacity-60 ${
                            isPaid
                              ? "border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)] hover:opacity-85"
                              : "border-[var(--dc-border-strong)] bg-[var(--dc-surface)] text-[var(--dc-text-secondary)] hover:border-[var(--dc-brand-border)] hover:text-[var(--dc-brand-text)]"
                          }`}
                          disabled={isToggling}
                          onClick={() => void handleTogglePaid(expense)}
                          type="button"
                        >
                          {isPaid ? (
                            <CheckCircle2 aria-hidden="true" size={14} />
                          ) : (
                            <Circle aria-hidden="true" size={14} />
                          )}
                          <span>{isPaid ? "Paga" : "Pagar"}</span>
                        </button>
                      </div>
                      {expense.notes && (
                        <small className="break-words text-xs text-[var(--dc-text-muted)]">
                          {expense.notes}
                        </small>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <AnimatePresence>
        {isCreateModalOpen && (
          <ExpenseFormModal
            defaultDueDate={defaultDueDate}
            onClose={() => setIsCreateModalOpen(false)}
            onCreated={handleExpenseCreated}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
