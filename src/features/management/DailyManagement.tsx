import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Gift,
  Lock,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  ShoppingBag,
  Tag,
  User,
  Wallet,
  X,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiError } from "../../api/client";
import {
  cancelProductSale,
  cancelServiceRecord,
  closeDailySettlement,
  getDailyReport,
  listProductSales,
  listServiceRecords,
  listServiceTypes,
} from "../../api/dailyCheckoutApi";
import { queryClient, queryKeys, useQueryScope } from "../../api/queryClient";
import type { ProductSale, ServiceRecord } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { ReportList } from "../../components/reports/ReportList";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { IconButton } from "../../components/ui/IconButton";
import { LoadingMessage } from "../../components/ui/LoadingMessage";
import { ModalOverlay } from "../../components/ui/ModalOverlay";
import { Panel } from "../../components/ui/Panel";
import { InlineMutationProgress } from "../../components/ui/ProgressBar";
import { getApiErrorMessage } from "../../lib/errors";
import {
  formatCurrency,
  formatIsoDate,
  getToday,
  paymentMethodLabel,
  paymentOptions,
  productCategoryLabel,
} from "../../lib/formatters";
import { useMotionPreference } from "../../ui/motion";
import { MoneyValue } from "../../ui/privacy";
import { ProductSalesList } from "../operation/ProductSalesList";
import {
  useManagementLoadingSync,
  useManagementRefreshToken,
} from "./managementContext";

type DailyMoveTab = "services" | "products" | "summary";
type RecordFilter = "all" | "pack" | "loyalty" | "tip";

type PendingConfirmModal =
  | { kind: "none" }
  | { kind: "close_settlement" }
  | { kind: "cancel_service"; record: ServiceRecord }
  | { kind: "cancel_product"; sale: ProductSale };

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function resolveInitialDate(paramDate: string | null): string {
  const today = getToday();
  if (
    paramDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(paramDate) &&
    paramDate <= today
  ) {
    return paramDate;
  }
  return today;
}

export function DailyManagement({
  refreshToken: propRefreshToken,
}: {
  refreshToken?: number;
}) {
  const outletRefreshToken = useManagementRefreshToken();
  const refreshToken = propRefreshToken ?? outletRefreshToken;
  const { role } = useAuth();
  const scope = useQueryScope();
  const { animationsEnabled } = useMotionPreference();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramDate = searchParams.get("date");

  const [localDate, setLocalDate] = useState(() => resolveInitialDate(paramDate));
  const date = paramDate ? resolveInitialDate(paramDate) : localDate;
  const [settlementSubmitting, setSettlementSubmitting] = useState(false);
  const [cancelingRecordId, setCancelingRecordId] = useState<string | null>(
    null,
  );
  const [cancelingProductSaleId, setCancelingProductSaleId] = useState<
    string | null
  >(null);
  const [confirmModal, setConfirmModal] = useState<PendingConfirmModal>({
    kind: "none",
  });
  const [showWaterfall, setShowWaterfall] = useState(false);
  const [expandedUserKey, setExpandedUserKey] = useState<string | null>(null);
  const [moveTab, setMoveTab] = useState<DailyMoveTab>("services");
  const [recordFilter, setRecordFilter] = useState<RecordFilter>("all");
  const [recordSearch, setRecordSearch] = useState("");
  const [errorDismissed, setErrorDismissed] = useState(false);

  const isAdminUser = role === "admin";
  const requestKey = `${date}|${scope}|${refreshToken}`;

  const recordsQuery = useQuery({
    queryKey: queryKeys.serviceRecords(scope, date),
    queryFn: () => listServiceRecords(date),
    staleTime: 30_000,
  });

  const reportQuery = useQuery({
    queryKey: queryKeys.dailyReport(scope, date),
    queryFn: () => getDailyReport(date),
    staleTime: 30_000,
  });

  const serviceTypesQuery = useQuery({
    queryKey: queryKeys.serviceTypes(scope),
    queryFn: listServiceTypes,
    staleTime: 10 * 60_000,
  });

  const productSalesQuery = useQuery({
    queryKey: queryKeys.productSales(scope, date),
    queryFn: () => listProductSales(date),
    enabled: isAdminUser,
    staleTime: 30_000,
  });

  const lastRefreshTokenRef = useRef(refreshToken);
  useEffect(() => {
    if (lastRefreshTokenRef.current === refreshToken) return;
    lastRefreshTokenRef.current = refreshToken;
    void recordsQuery.refetch();
    void reportQuery.refetch();
    void serviceTypesQuery.refetch();
    if (isAdminUser) {
      void productSalesQuery.refetch();
    }
  }, [
    isAdminUser,
    productSalesQuery,
    recordsQuery,
    refreshToken,
    reportQuery,
    serviceTypesQuery,
  ]);

  const records = useMemo(() => recordsQuery.data ?? [], [recordsQuery.data]);
  const report = reportQuery.data ?? null;
  const serviceTypes = serviceTypesQuery.data ?? [];
  const productSales = isAdminUser ? (productSalesQuery.data ?? []) : [];

  const loading =
    recordsQuery.isPending ||
    reportQuery.isPending ||
    serviceTypesQuery.isPending ||
    (isAdminUser && productSalesQuery.isPending);

  const isFetching =
    recordsQuery.isFetching ||
    reportQuery.isFetching ||
    serviceTypesQuery.isFetching ||
    (isAdminUser && productSalesQuery.isFetching);

  const loadedSteps =
    (!recordsQuery.isPending ? 1 : 0) +
    (!reportQuery.isPending ? 1 : 0) +
    (!serviceTypesQuery.isPending ? 1 : 0) +
    (isAdminUser && !productSalesQuery.isPending ? 1 : 0);

  const rawError =
    recordsQuery.error ??
    reportQuery.error ??
    serviceTypesQuery.error ??
    (isAdminUser ? productSalesQuery.error : null);
  const error =
    !errorDismissed && rawError
      ? getApiErrorMessage(rawError, "Não foi possível carregar os dados do dia.")
      : null;

  useManagementLoadingSync(isFetching);

  function changeDate(value: string) {
    if (!value) return;
    setErrorDismissed(false);
    setExpandedUserKey(null);
    setLocalDate(value);
    if (searchParams.has("date")) {
      const next = new URLSearchParams(searchParams);
      next.set("date", value);
      setSearchParams(next, { replace: true });
    }
  }

  function navigateDate(direction: -1 | 1) {
    const [year, month, day] = date.split("-").map(Number);
    const nextDate = new Date(Date.UTC(year, month - 1, day + direction));
    changeDate(nextDate.toISOString().slice(0, 10));
  }

  const calculatedSettlement = report?.settlement;
  const displayedSettlement = calculatedSettlement
    ? {
        status:
          calculatedSettlement.persistenceStatus === "closed"
            ? ("closed" as const)
            : ("open" as const),
        closureType: calculatedSettlement.closedSettlement?.closureType ?? null,
        closedAt: calculatedSettlement.closedSettlement?.closedAt ?? null,
        closedBy: calculatedSettlement.closedSettlement?.closedBy ?? null,
        admin:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement?.admin ??
              calculatedSettlement.admin)
            : calculatedSettlement.admin,
        dailyOperators:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement?.dailyOperators ??
              calculatedSettlement.dailyOperators)
            : calculatedSettlement.dailyOperators,
        grossServicesCents:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement?.grossServicesCents ??
              calculatedSettlement.grossServicesCents)
            : calculatedSettlement.grossServicesCents,
        tipsCents:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement?.tipsCents ??
              calculatedSettlement.tipsCents ??
              0)
            : (calculatedSettlement.tipsCents ?? 0),
        dailyOperatorsTipsCents:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement?.dailyOperatorsTipsCents ??
              calculatedSettlement.dailyOperatorsTipsCents ??
              0)
            : (calculatedSettlement.dailyOperatorsTipsCents ?? 0),
        dailyOperatorsTotalDueCents:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement
                ?.dailyOperatorsTotalDueCents ??
              calculatedSettlement.dailyOperatorsTotalDueCents)
            : calculatedSettlement.dailyOperatorsTotalDueCents,
        unidentifiedServicesCents:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement
                ?.unidentifiedServicesCents ??
              calculatedSettlement.unidentifiedServicesCents)
            : calculatedSettlement.unidentifiedServicesCents,
        unidentifiedServiceCount:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement
                ?.unidentifiedServiceCount ??
              calculatedSettlement.unidentifiedServiceCount)
            : calculatedSettlement.unidentifiedServiceCount,
        packSalesCents:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement?.packSalesCents ??
              calculatedSettlement.packSalesCents ??
              report.packSalesCents ??
              0)
            : (calculatedSettlement.packSalesCents ??
              report.packSalesCents ??
              0),
        productSalesCents:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement?.productSalesCents ??
              calculatedSettlement.closedSettlement?.admin.productSalesCents ??
              calculatedSettlement.productSalesCents ??
              calculatedSettlement.admin.productSalesCents ??
              report.grossProductsCents ??
              0)
            : (calculatedSettlement.productSalesCents ??
              calculatedSettlement.admin.productSalesCents ??
              report.grossProductsCents ??
              0),
        packCommissionDeductionCents:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement
                ?.packCommissionDeductionCents ??
              calculatedSettlement.packCommissionDeductionCents ??
              0)
            : (calculatedSettlement.packCommissionDeductionCents ?? 0),
        loyaltyCommissionDeductionCents:
          calculatedSettlement.persistenceStatus === "closed"
            ? (calculatedSettlement.closedSettlement
                ?.loyaltyCommissionDeductionCents ??
              calculatedSettlement.loyaltyCommissionDeductionCents ??
              0)
            : (calculatedSettlement.loyaltyCommissionDeductionCents ?? 0),
        current: calculatedSettlement,
      }
    : null;

  const filteredRecords = useMemo(() => {
    const q = recordSearch.trim().toLowerCase();
    return records.filter((record) => {
      if (recordFilter === "pack" && !record.clientPackId) return false;
      if (recordFilter === "loyalty" && !record.isLoyaltyReward) return false;
      if (recordFilter === "tip" && !((record.tipCents ?? 0) > 0)) return false;
      if (!q) return true;
      const haystack =
        `${record.serviceName ?? ""} ${record.clientName ?? ""} ${record.createdBy?.name ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [recordFilter, recordSearch, records]);

  const serviceSummaries = [
    ...serviceTypes.map((service) => {
      const summary = report?.services.find(
        (item) => item.serviceTypeId === service.id,
      );
      return {
        label: service.name,
        detail: `${summary?.quantity ?? 0} atendimento(s)`,
        value: formatCurrency(summary?.totalCents ?? 0),
      };
    }),
    ...(report?.services ?? [])
      .filter(
        (summary) =>
          !serviceTypes.some((service) => service.id === summary.serviceTypeId),
      )
      .map((summary) => ({
        label: summary.serviceName,
        detail: `${summary.quantity} atendimento(s)`,
        value: formatCurrency(summary.totalCents),
      })),
  ];

  const paymentSummaries = paymentOptions.map((option) => {
    const summary = report?.paymentMethods.find(
      (item) => item.paymentMethod === option.value,
    );
    const tipsCents = summary?.tipsCents ?? 0;
    const productsCents = role === "admin" ? (summary?.productsCents ?? 0) : 0;
    const servicesCents =
      summary?.servicesCents ??
      (summary?.totalCents ?? 0) - tipsCents - productsCents;
    const countLabel = `${summary?.quantity ?? 0} pgto(s)`;
    const breakdownParts = [
      countLabel,
      ...(productsCents > 0 || tipsCents > 0
        ? [
            servicesCents > 0 ? (
              <>
                Serv.: <MoneyValue>{formatCurrency(servicesCents)}</MoneyValue>
              </>
            ) : null,
            productsCents > 0 ? (
              <>
                Prod.: <MoneyValue>{formatCurrency(productsCents)}</MoneyValue>
              </>
            ) : null,
            tipsCents > 0 ? (
              <>
                Gorj.: +<MoneyValue>{formatCurrency(tipsCents)}</MoneyValue>
              </>
            ) : null,
          ]
        : []),
    ].filter((part) => part !== null);
    return {
      label: option.label,
      detail: (
        <>
          {breakdownParts.map((part, idx) => (
            <span key={idx}>
              {idx > 0 ? " · " : ""}
              {part}
            </span>
          ))}
        </>
      ),
      value: formatCurrency(summary?.totalCents ?? 0),
    };
  });

  const productCategorySummaries = (report?.productsByCategory ?? []).map(
    (item) => ({
      label: productCategoryLabel(item.category),
      detail: `${item.unitsCount} un. · ${item.saleCount} ${item.saleCount === 1 ? "venda" : "vendas"}`,
      value: formatCurrency(item.totalCents),
    }),
  );

  const productSummaries = (report?.products ?? []).map((item) => ({
    label: item.productName,
    detail: `${productCategoryLabel(item.category)} · ${item.unitsCount} un.`,
    value: formatCurrency(item.totalCents),
  }));

  async function executeCloseSettlement() {
    if (role !== "admin" || settlementSubmitting) return;
    setSettlementSubmitting(true);
    try {
      await closeDailySettlement(date);
      const updatedReport = await getDailyReport(date);
      queryClient.setQueryData(queryKeys.dailyReport(scope, date), updatedReport);
      setConfirmModal({ kind: "none" });
      toast.success("Caixa fechado com sucesso.");
    } catch (cause: unknown) {
      if (cause instanceof ApiError && cause.status === 409) {
        try {
          const updatedReport = await getDailyReport(date);
          queryClient.setQueryData(
            queryKeys.dailyReport(scope, date),
            updatedReport,
          );
          setConfirmModal({ kind: "none" });
          toast.info("Este caixa já foi fechado. Os dados foram atualizados.", {
            duration: 5000,
          });
        } catch (refreshCause: unknown) {
          toast.error(
            getApiErrorMessage(
              refreshCause,
              "O caixa já foi fechado, mas não foi possível atualizar os dados.",
            ),
            { duration: 6000 },
          );
        }
      } else {
        toast.error(
          cause instanceof ApiError && cause.status === 403
            ? "Seu perfil não possui permissão para fechar o caixa."
            : getApiErrorMessage(cause, "Não foi possível fechar o caixa."),
          { duration: 6000 },
        );
      }
    } finally {
      setSettlementSubmitting(false);
    }
  }

  async function executeCancelServiceRecord(record: ServiceRecord) {
    if (cancelingRecordId) return;
    const isPackCut = Boolean(record.clientPackId);
    const isLoyaltyReward = Boolean(record.isLoyaltyReward);

    setCancelingRecordId(record.id);
    try {
      await cancelServiceRecord(
        record.id,
        "Cancelado na tela de gestão diária",
        record.clientId ?? undefined,
      );
      const [updatedRecords, updatedReport] = await Promise.all([
        listServiceRecords(date),
        getDailyReport(date),
      ]);
      queryClient.setQueryData(
        queryKeys.serviceRecords(scope, date),
        updatedRecords,
      );
      queryClient.setQueryData(
        queryKeys.dailyReport(scope, date),
        updatedReport,
      );
      setConfirmModal({ kind: "none" });
      toast.success(
        isLoyaltyReward
          ? `Resgate de fidelidade cancelado e prêmio devolvido${record.clientName ? ` para ${record.clientName}` : ""}.`
          : isPackCut
            ? `Atendimento cancelado e 1 corte devolvido ao pacote${record.clientName ? ` de ${record.clientName}` : ""}.`
            : "Atendimento cancelado com sucesso.",
      );
    } catch (cause: unknown) {
      toast.error(
        getApiErrorMessage(
          cause,
          "Não foi possível cancelar o atendimento selecionado.",
        ),
        { duration: 6000 },
      );
    } finally {
      setCancelingRecordId(null);
    }
  }

  async function executeCancelProductSale(sale: ProductSale) {
    if (cancelingProductSaleId) return;
    setCancelingProductSaleId(sale.id);
    try {
      await cancelProductSale(sale.id, "Cancelado na tela de gestão diária");
      const [updatedSales, updatedReport] = await Promise.all([
        listProductSales(date),
        getDailyReport(date),
      ]);
      queryClient.setQueryData(
        queryKeys.productSales(scope, date),
        updatedSales,
      );
      queryClient.setQueryData(
        queryKeys.dailyReport(scope, date),
        updatedReport,
      );
      setConfirmModal({ kind: "none" });
      toast.success(`Venda de "${sale.productName}" cancelada com sucesso.`);
    } catch (cause: unknown) {
      toast.error(
        getApiErrorMessage(
          cause,
          "Não foi possível cancelar a venda selecionada.",
        ),
        { duration: 6000 },
      );
    } finally {
      setCancelingProductSaleId(null);
    }
  }

  const adminTotalForSplit = Math.max(
    0,
    displayedSettlement?.admin.totalDueCents ?? 0,
  );
  const opsTotalForSplit = Math.max(
    0,
    displayedSettlement?.dailyOperatorsTotalDueCents ?? 0,
  );
  const hasSplitMovement = adminTotalForSplit + opsTotalForSplit > 0;
  const splitSum = hasSplitMovement ? adminTotalForSplit + opsTotalForSplit : 1;
  const adminSplitPct = Math.round((adminTotalForSplit / splitSum) * 100);
  const opsSplitPct = 100 - adminSplitPct;

  const isActionBusy =
    settlementSubmitting ||
    Boolean(cancelingRecordId) ||
    Boolean(cancelingProductSaleId);

  return (
    <div className="grid min-w-0 gap-4">
      {/* Compact Date Stepper */}
      <div className="grid min-w-0 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)] sm:p-3.5">
        <div className="flex min-w-0 items-center gap-1.5 sm:max-w-sm">
          <button
            aria-label="Dia anterior"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] text-[var(--dc-brand-text)] transition hover:border-[var(--dc-brand)] hover:bg-[var(--dc-brand-soft)]"
            onClick={() => navigateDate(-1)}
            title="Dia anterior"
            type="button"
          >
            <ChevronLeft aria-hidden="true" size={18} />
          </button>
          <input
            aria-label="Data do acompanhamento"
            className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] px-3 text-sm font-semibold text-[var(--dc-text)] focus-visible:outline-2 focus-visible:outline-[var(--dc-brand)]"
            id="report-date"
            max={getToday()}
            onChange={(event) => changeDate(event.target.value)}
            type="date"
            value={date}
          />
          <button
            aria-label="Próximo dia"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] text-[var(--dc-brand-text)] transition hover:border-[var(--dc-brand)] hover:bg-[var(--dc-brand-soft)] disabled:cursor-not-allowed disabled:opacity-40"
            disabled={date >= getToday()}
            onClick={() => navigateDate(1)}
            title="Próximo dia"
            type="button"
          >
            <ChevronRight aria-hidden="true" size={18} />
          </button>
        </div>
      </div>

      {loading && (
        <LoadingMessage
          completedSteps={loadedSteps}
          resetKey={requestKey}
          totalSteps={role === "admin" ? 4 : 3}
          variant="metrics"
        >
          Carregando dados do dia...
        </LoadingMessage>
      )}

      {error && (
        <EmptyState
          action={
            <Button
              className="!min-h-10 inline-flex items-center gap-1.5 px-3.5 text-sm"
              onClick={() => {
                setErrorDismissed(false);
                void Promise.all([
                  recordsQuery.refetch(),
                  reportQuery.refetch(),
                  ...(isAdminUser ? [productSalesQuery.refetch()] : []),
                ]);
              }}
              type="button"
              variant="secondary"
            >
              <RefreshCw size={15} />
              <span>Tentar novamente</span>
            </Button>
          }
          icon={<AlertCircle size={28} />}
          title="Não foi possível carregar o relatório diário"
          variant="error"
        >
          {error}
        </EmptyState>
      )}

      {!loading && !error && report && (
        <>
          {role === "daily_operator" && report.operatorShare ? (
            <Panel className="motion-content grid gap-3.5 !p-4 sm:!p-5" key={date}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="mb-0.5 text-xs font-bold uppercase tracking-wider text-[var(--dc-brand-text)]">
                    Meus ganhos no dia
                  </p>
                  <strong className="block text-3xl font-extrabold tracking-tight tabular-nums text-[var(--dc-brand-text)]">
                    <MoneyValue>
                      {formatCurrency(report.operatorShare.operatorShareCents)}
                    </MoneyValue>
                  </strong>
                  <span className="text-xs text-[var(--dc-text-muted)]">
                    {report.operatorShare.serviceCount}{" "}
                    {report.operatorShare.serviceCount === 1
                      ? "atendimento"
                      : "atendimentos"}{" "}
                    · {report.operatorShare.sharePercentage}% serviços
                    {(report.operatorShare.tipsCents ?? 0) > 0
                      ? " + 100% gorjetas"
                      : ""}
                  </span>
                </div>
                <span className="rounded-full border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] px-3 py-1 text-xs font-bold text-[var(--dc-brand-text)]">
                  Líquido operador
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-3 text-xs">
                  <span className="block font-semibold text-[var(--dc-text-muted)]">
                    Bruto serviços
                  </span>
                  <strong className="text-base font-extrabold tabular-nums text-[var(--dc-text)]">
                    <MoneyValue>
                      {formatCurrency(report.operatorShare.grossServicesCents)}
                    </MoneyValue>
                  </strong>
                </div>
                <div className="rounded-xl border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] p-3 text-xs">
                  <span className="block font-semibold text-[var(--dc-brand-text)]">
                    Gorjetas (100%)
                  </span>
                  <strong className="text-base font-extrabold tabular-nums text-[var(--dc-brand-text)]">
                    +
                    <MoneyValue>
                      {formatCurrency(report.operatorShare.tipsCents ?? 0)}
                    </MoneyValue>
                  </strong>
                </div>
                {((report.operatorShare.packCutsCount ?? 0) > 0 ||
                  (report.operatorShare.loyaltyCutsCount ?? 0) > 0) && (
                  <div className="col-span-2 rounded-xl border border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] p-3 text-xs text-[var(--dc-warn)] sm:col-span-1">
                    <span className="block font-bold">Pacotes & Fidelidade</span>
                    <strong className="text-base font-extrabold tabular-nums">
                      +
                      <MoneyValue>
                        {formatCurrency(
                          (report.operatorShare.packCommissionCents ?? 0) +
                            (report.operatorShare.loyaltyCommissionCents ?? 0),
                        )}
                      </MoneyValue>
                    </strong>
                    <span className="block opacity-90">
                      {(report.operatorShare.packCutsCount ?? 0) > 0
                        ? `${report.operatorShare.packCutsCount} pac.`
                        : ""}
                      {(report.operatorShare.packCutsCount ?? 0) > 0 &&
                      (report.operatorShare.loyaltyCutsCount ?? 0) > 0
                        ? " · "
                        : ""}
                      {(report.operatorShare.loyaltyCutsCount ?? 0) > 0
                        ? `${report.operatorShare.loyaltyCutsCount} fid.`
                        : ""}
                    </span>
                  </div>
                )}
              </div>
            </Panel>
          ) : (
            displayedSettlement && (
              <>
                {/* Divergence / unidentified alerts */}
                {displayedSettlement.current
                  ?.hasDifferenceFromCurrentCalculation && (
                  <div className="rounded-xl border border-[var(--dc-danger-border)] bg-[var(--dc-danger-soft)] p-3.5 text-xs text-[var(--dc-danger)]">
                    <strong className="block font-bold">
                      Divergência entre registros atuais e o fechamento salvo
                    </strong>
                    <p className="m-0 mt-1">
                      O snapshot histórico continua oficial. Diferença Admin:{" "}
                      <b className="tabular-nums">
                        <MoneyValue>
                          {formatCurrency(
                            displayedSettlement.current.differences
                              ?.adminTotalDueCents ?? 0,
                          )}
                        </MoneyValue>
                      </b>{" "}
                      · Operadores:{" "}
                      <b className="tabular-nums">
                        <MoneyValue>
                          {formatCurrency(
                            displayedSettlement.current.differences
                              ?.dailyOperatorsTotalDueCents ?? 0,
                          )}
                        </MoneyValue>
                      </b>
                      .
                    </p>
                  </div>
                )}

                {displayedSettlement.unidentifiedServiceCount > 0 && (
                  <div className="rounded-xl border border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] p-3 text-xs text-[var(--dc-warn)]">
                    <strong>
                      {displayedSettlement.unidentifiedServiceCount}{" "}
                      {displayedSettlement.unidentifiedServiceCount === 1
                        ? "atendimento sem autor identificado"
                        : "atendimentos sem autor identificado"}
                    </strong>{" "}
                    —{" "}
                    <b className="tabular-nums">
                      <MoneyValue>
                        {formatCurrency(
                          displayedSettlement.unidentifiedServicesCents,
                        )}
                      </MoneyValue>
                    </b>
                  </div>
                )}

                {/* Settlement Split Command Center */}
                <Panel className="motion-content grid gap-3.5 !p-4 sm:!p-5" key={date}>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--dc-border)] pb-3">
                    <div className="min-w-0">
                      <p className="m-0 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--dc-text-muted)]">
                        Apuração do dia
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            displayedSettlement.status === "closed"
                              ? "bg-[var(--dc-brand)]"
                              : "bg-[var(--dc-warn)]"
                          }`}
                        />
                        <h2 className="m-0 text-sm font-bold leading-tight text-[var(--dc-text)] sm:text-base">
                          {displayedSettlement.status === "closed"
                            ? displayedSettlement.closureType === "automatic"
                              ? "Fechado automaticamente"
                              : "Caixa fechado"
                            : "Caixa aberto"}
                        </h2>
                      </div>
                      {displayedSettlement.status === "closed" &&
                        displayedSettlement.closedAt && (
                          <p className="m-0 mt-1 text-xs text-[var(--dc-text-muted)]">
                            {displayedSettlement.closureType === "automatic"
                              ? `Fechamento automático realizado em ${formatDateTime(displayedSettlement.closedAt)} (virada do dia).`
                              : `Fechado em ${formatDateTime(displayedSettlement.closedAt)}${
                                  displayedSettlement.closedBy
                                    ? ` por ${displayedSettlement.closedBy.userName}`
                                    : ""
                                }`}
                          </p>
                        )}
                    </div>

                    {displayedSettlement.status === "open" ? (
                      <Button
                        className="!min-h-9 h-9 inline-flex shrink-0 items-center gap-1.5 px-3 text-xs whitespace-nowrap"
                        disabled={settlementSubmitting}
                        onClick={() =>
                          setConfirmModal({ kind: "close_settlement" })
                        }
                        type="button"
                      >
                        <Lock aria-hidden="true" size={13} />
                        <span>Fechar caixa</span>
                      </Button>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--dc-text-muted)]">
                        <Lock aria-hidden="true" size={12} />
                        <span>Snapshot oficial</span>
                      </span>
                    )}
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3.5">
                    <div className="rounded-xl border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] p-3.5 sm:p-4">
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--dc-brand-text)]">
                        Fica na Barbearia (Admin)
                      </span>
                      <strong
                        className={`mt-1 block text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl ${
                          displayedSettlement.admin.totalDueCents < 0
                            ? "text-[var(--dc-danger)]"
                            : "text-[var(--dc-brand-text)]"
                        }`}
                      >
                        <MoneyValue>
                          {formatCurrency(displayedSettlement.admin.totalDueCents)}
                        </MoneyValue>
                      </strong>
                      <span className="text-xs text-[var(--dc-text-muted)]">
                        {displayedSettlement.admin.totalDueCents < 0 ? (
                          "Saldo a cobrir no repasse"
                        ) : (
                          <>
                            Receita bruta do dia:{" "}
                            <MoneyValue>
                              {formatCurrency(report.grossRevenueCents)}
                            </MoneyValue>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-3.5 sm:p-4">
                      <span className="text-xs font-bold uppercase tracking-wider text-[var(--dc-text-muted)]">
                        Repasse aos Operadores
                      </span>
                      <strong className="mt-1 block text-2xl font-extrabold tracking-tight tabular-nums text-[var(--dc-text)] sm:text-3xl">
                        <MoneyValue>
                          {formatCurrency(
                            displayedSettlement.dailyOperatorsTotalDueCents,
                          )}
                        </MoneyValue>
                      </strong>
                      <span className="text-xs text-[var(--dc-text-muted)]">
                        {displayedSettlement.dailyOperatorsTipsCents > 0 ? (
                          <>
                            Inclui{" "}
                            <MoneyValue>
                              {formatCurrency(
                                displayedSettlement.dailyOperatorsTipsCents,
                              )}
                            </MoneyValue>{" "}
                            de gorjetas
                          </>
                        ) : (
                          "50% sobre serviços realizados"
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Proportional split bar */}
                  {hasSplitMovement && (
                    <div className="grid gap-1">
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--dc-border)]">
                        <m.div
                          animate={{ width: `${adminSplitPct}%` }}
                          initial={animationsEnabled ? { width: 0 } : false}
                          style={{ backgroundColor: "var(--dc-chart-revenue)" }}
                          transition={
                            animationsEnabled
                              ? { duration: 0.55, ease: [0.22, 1, 0.36, 1] }
                              : { duration: 0 }
                          }
                        />
                        <m.div
                          animate={{ width: `${opsSplitPct}%` }}
                          initial={animationsEnabled ? { width: 0 } : false}
                          style={{ backgroundColor: "var(--dc-chart-tip)" }}
                          transition={
                            animationsEnabled
                              ? {
                                  duration: 0.55,
                                  delay: 0.06,
                                  ease: [0.22, 1, 0.36, 1],
                                }
                              : { duration: 0 }
                          }
                        />
                      </div>
                      <div className="flex justify-between text-xs font-semibold tabular-nums text-[var(--dc-text-muted)]">
                        <span>Barbearia {adminSplitPct}%</span>
                        <span>Operadores {opsSplitPct}%</span>
                      </div>
                    </div>
                  )}

                  {/* Mini KPI strip: Serviços / Produtos / Gorjetas */}
                  <div className="grid grid-cols-3 gap-2 border-t border-[var(--dc-border)] pt-3 text-center text-xs tabular-nums">
                    <div className="rounded-lg bg-[var(--dc-surface-muted)] px-2 py-2">
                      <span className="block text-[var(--dc-text-muted)]">
                        Serviços
                      </span>
                      <strong className="text-[var(--dc-text)]">
                        <MoneyValue>
                          {formatCurrency(report.grossServicesCents)}
                        </MoneyValue>
                      </strong>
                      <span className="block text-[11px] text-[var(--dc-text-muted)]">
                        {report.serviceCount} atend.
                      </span>
                    </div>
                    <div className="rounded-lg bg-[var(--dc-surface-muted)] px-2 py-2">
                      <span className="block text-[var(--dc-text-muted)]">
                        Produtos
                      </span>
                      <strong className="text-[var(--dc-brand-text)]">
                        <MoneyValue>
                          {formatCurrency(report.grossProductsCents ?? 0)}
                        </MoneyValue>
                      </strong>
                      <span className="block text-[11px] text-[var(--dc-text-muted)]">
                        {report.productUnitsCount ?? 0} un.
                      </span>
                    </div>
                    <div className="rounded-lg bg-[var(--dc-surface-muted)] px-2 py-2">
                      <span className="block text-[var(--dc-text-muted)]">
                        Gorjetas
                      </span>
                      <strong className="text-[var(--dc-text)]">
                        <MoneyValue>
                          {formatCurrency(report.tipsCents ?? 0)}
                        </MoneyValue>
                      </strong>
                      <span className="block text-[11px] text-[var(--dc-text-muted)]">
                        100% prof.
                      </span>
                    </div>
                  </div>

                  {/* Collapsible Calculation Memory */}
                  <div className="border-t border-[var(--dc-border)] pt-2.5">
                    <button
                      aria-expanded={showWaterfall}
                      className="flex w-full items-center justify-between text-xs font-bold text-[var(--dc-text)]"
                      onClick={() => setShowWaterfall((current) => !current)}
                      type="button"
                    >
                      <span>Memória de cálculo do caixa</span>
                      <span className="inline-flex items-center gap-1 text-[var(--dc-text-muted)]">
                        {showWaterfall ? "Ocultar" : "Ver"}
                        {showWaterfall ? (
                          <ChevronUp size={15} />
                        ) : (
                          <ChevronDown size={15} />
                        )}
                      </span>
                    </button>
                    {showWaterfall && (
                      <div className="mt-2.5 grid gap-1.5 text-xs tabular-nums sm:grid-cols-2 sm:gap-x-6">
                        <div className="flex justify-between py-0.5">
                          <span className="text-[var(--dc-text-muted)]">
                            + Atendimentos próprios
                          </span>
                          <strong className="text-[var(--dc-text)]">
                            <MoneyValue>
                              {formatCurrency(
                                displayedSettlement.admin.ownServicesCents,
                              )}
                            </MoneyValue>
                          </strong>
                        </div>
                        <div className="flex justify-between py-0.5">
                          <span className="text-[var(--dc-text-muted)]">
                            + 50% serviços operadores
                          </span>
                          <strong className="text-[var(--dc-text)]">
                            <MoneyValue>
                              {formatCurrency(
                                displayedSettlement.admin
                                  .dailyOperatorsShareCents,
                              )}
                            </MoneyValue>
                          </strong>
                        </div>
                        {displayedSettlement.productSalesCents > 0 && (
                          <div className="flex justify-between py-0.5">
                            <span className="text-[var(--dc-text-muted)]">
                              + Produtos vendidos (100%)
                            </span>
                            <strong className="text-[var(--dc-brand-text)]">
                              <MoneyValue>
                                {formatCurrency(
                                  displayedSettlement.productSalesCents,
                                )}
                              </MoneyValue>
                            </strong>
                          </div>
                        )}
                        {displayedSettlement.packSalesCents > 0 && (
                          <div className="flex justify-between py-0.5">
                            <span className="text-[var(--dc-text-muted)]">
                              + Pacotes vendidos hoje
                            </span>
                            <strong className="text-[var(--dc-brand-text)]">
                              <MoneyValue>
                                {formatCurrency(displayedSettlement.packSalesCents)}
                              </MoneyValue>
                            </strong>
                          </div>
                        )}
                        {(displayedSettlement.admin.tipsCents ?? 0) > 0 && (
                          <div className="flex justify-between py-0.5">
                            <span className="text-[var(--dc-text-muted)]">
                              + Gorjetas próprias (Admin)
                            </span>
                            <strong className="text-[var(--dc-brand-text)]">
                              <MoneyValue>
                                {formatCurrency(
                                  displayedSettlement.admin.tipsCents ?? 0,
                                )}
                              </MoneyValue>
                            </strong>
                          </div>
                        )}
                        {displayedSettlement.packCommissionDeductionCents >
                          0 && (
                          <div className="flex justify-between py-0.5 text-[var(--dc-danger)]">
                            <span>− Repasse cortes de pacote</span>
                            <strong>
                              −{" "}
                              <MoneyValue>
                                {formatCurrency(
                                  displayedSettlement.packCommissionDeductionCents,
                                )}
                              </MoneyValue>
                            </strong>
                          </div>
                        )}
                        {displayedSettlement.loyaltyCommissionDeductionCents >
                          0 && (
                          <div className="flex justify-between py-0.5 text-[var(--dc-danger)]">
                            <span>− Comissão fidelidade (op.)</span>
                            <strong>
                              −{" "}
                              <MoneyValue>
                                {formatCurrency(
                                  displayedSettlement.loyaltyCommissionDeductionCents,
                                )}
                              </MoneyValue>
                            </strong>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </Panel>

                {/* Unified Team Cards */}
                {(report.users ?? []).length > 0 && (
                  <section className="grid gap-2.5">
                    <h2 className="m-0 text-sm font-bold text-[var(--dc-text)]">
                      Equipe no dia ({report.users.length})
                    </h2>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {report.users.map((user) => {
                        const userKey = user.userId ?? "unknown-author";
                        const isOp = user.role === "daily_operator";
                        const opSettlement = isOp
                          ? displayedSettlement.dailyOperators.find(
                              (op) => op.userId === user.userId,
                            )
                          : undefined;
                        const expanded = expandedUserKey === userKey;
                        const tips = opSettlement?.tipsCents ?? user.tipsCents ?? 0;
                        const packComm =
                          opSettlement?.packCommissionCents ??
                          user.packCommissionCents ??
                          0;
                        const loyaltyComm =
                          opSettlement?.loyaltyCommissionCents ??
                          user.loyaltyCommissionCents ??
                          0;
                        const opDue =
                          opSettlement?.operatorShareCents ??
                          user.operatorShareCents ??
                          0;

                        return (
                          <article
                            className="grid gap-2.5 rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-3.5 text-xs shadow-[0_0.35rem_1rem_rgb(23_33_27/3%)]"
                            key={userKey}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <strong className="block truncate text-sm text-[var(--dc-text)]">
                                  {user.userName}
                                </strong>
                                <span className="text-[var(--dc-text-muted)]">
                                  {user.role === "admin"
                                    ? "Admin"
                                    : isOp
                                      ? "Operador"
                                      : "Não identificado"}{" "}
                                  · {user.serviceCount} atend.
                                </span>
                              </div>
                              <div className="shrink-0 text-right tabular-nums">
                                <span className="block text-[11px] font-semibold text-[var(--dc-text-muted)]">
                                  {isOp ? "Pagar" : "Bruto"}
                                </span>
                                <strong className="text-base font-extrabold text-[var(--dc-brand-text)]">
                                  <MoneyValue>
                                    {formatCurrency(
                                      isOp ? opDue : user.grossRevenueCents,
                                    )}
                                  </MoneyValue>
                                </strong>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5 tabular-nums">
                              {isOp && (
                                <span className="rounded-md border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] px-2 py-0.5 text-[var(--dc-text-secondary)]">
                                  Bruto:{" "}
                                  <b>
                                    <MoneyValue>
                                      {formatCurrency(user.grossServicesCents)}
                                    </MoneyValue>
                                  </b>
                                </span>
                              )}
                              {tips > 0 && (
                                <span className="rounded-md border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] px-2 py-0.5 text-[var(--dc-brand-text)]">
                                  Gorj.:{" "}
                                  <b>
                                    +<MoneyValue>{formatCurrency(tips)}</MoneyValue>
                                  </b>
                                </span>
                              )}
                              {packComm > 0 && (
                                <span className="rounded-md border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] px-2 py-0.5 text-[var(--dc-brand-text)]">
                                  Pacote ({user.packCutsCount ?? 0}):{" "}
                                  <b>
                                    +
                                    <MoneyValue>
                                      {formatCurrency(packComm)}
                                    </MoneyValue>
                                  </b>
                                </span>
                              )}
                              {loyaltyComm > 0 && (
                                <span className="rounded-md border border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] px-2 py-0.5 text-[var(--dc-warn)]">
                                  Fid. ({user.loyaltyCutsCount ?? 0}):{" "}
                                  <b>
                                    +
                                    <MoneyValue>
                                      {formatCurrency(loyaltyComm)}
                                    </MoneyValue>
                                  </b>
                                </span>
                              )}
                            </div>

                            {user.services.length > 0 && (
                              <>
                                <button
                                  className="w-fit text-xs font-bold text-[var(--dc-brand-text)] hover:underline"
                                  onClick={() =>
                                    setExpandedUserKey(expanded ? null : userKey)
                                  }
                                  type="button"
                                >
                                  {expanded
                                    ? "Ocultar serviços ▲"
                                    : "Ver serviços realizados ▼"}
                                </button>
                                {expanded && (
                                  <ul className="m-0 grid list-none gap-1.5 border-t border-[var(--dc-border)] p-0 pt-2">
                                    {user.services.map((svc) => (
                                      <li
                                        className="flex justify-between gap-2 tabular-nums"
                                        key={svc.serviceTypeId}
                                      >
                                        <span className="text-[var(--dc-text-secondary)]">
                                          {svc.quantity}× {svc.serviceName}
                                        </span>
                                        <strong className="text-[var(--dc-text)]">
                                          <MoneyValue>
                                            {formatCurrency(svc.totalCents)}
                                          </MoneyValue>
                                        </strong>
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
                  </section>
                )}
              </>
            )
          )}

          {/* Tabbed Daily Movements */}
          <section className="overflow-hidden rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] shadow-[0_0.5rem_1.5rem_rgb(23_33_27/5%)]">
            <div
              className={`grid gap-1 border-b border-[var(--dc-border)] p-1.5 ${
                isAdminUser ? "grid-cols-3" : "grid-cols-2"
              }`}
              role="tablist"
            >
              <button
                aria-selected={moveTab === "services"}
                className={`min-h-9 rounded-xl px-2 py-2 text-xs font-bold transition ${
                  moveTab === "services"
                    ? "border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]"
                    : "border border-transparent text-[var(--dc-text-muted)] hover:bg-[var(--dc-surface-hover)]"
                }`}
                onClick={() => setMoveTab("services")}
                role="tab"
                type="button"
              >
                Atend. ({records.length})
              </button>
              {isAdminUser && (
                <button
                  aria-selected={moveTab === "products"}
                  className={`min-h-9 rounded-xl px-2 py-2 text-xs font-bold transition ${
                    moveTab === "products"
                      ? "border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]"
                      : "border border-transparent text-[var(--dc-text-muted)] hover:bg-[var(--dc-surface-hover)]"
                  }`}
                  onClick={() => setMoveTab("products")}
                  role="tab"
                  type="button"
                >
                  Prod. ({productSales.length})
                </button>
              )}
              <button
                aria-selected={moveTab === "summary"}
                className={`min-h-9 rounded-xl px-2 py-2 text-xs font-bold transition ${
                  moveTab === "summary"
                    ? "border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]"
                    : "border border-transparent text-[var(--dc-text-muted)] hover:bg-[var(--dc-surface-hover)]"
                }`}
                onClick={() => setMoveTab("summary")}
                role="tab"
                type="button"
              >
                Resumo
              </button>
            </div>

            <div className="p-3.5 sm:p-4">
              {moveTab === "services" && (
                <div className="grid gap-3">
                  <div className="grid gap-2 sm:flex sm:items-center sm:justify-between">
                    <div className="relative flex-1 sm:max-w-xs">
                      <Search
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dc-text-muted)]"
                        size={15}
                      />
                      <input
                        aria-label="Buscar atendimento do dia"
                        className="h-9 w-full rounded-lg border border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] pl-9 pr-8 text-xs text-[var(--dc-text)] focus-visible:outline-2 focus-visible:outline-[var(--dc-brand)]"
                        onChange={(event) => setRecordSearch(event.target.value)}
                        placeholder="Buscar serviço, cliente ou barbeiro..."
                        type="search"
                        value={recordSearch}
                      />
                      {recordSearch && (
                        <button
                          aria-label="Limpar busca"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--dc-text-muted)]"
                          onClick={() => setRecordSearch("")}
                          type="button"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {(
                        [
                          { id: "all", label: "Todos" },
                          { id: "pack", label: "Pacote" },
                          { id: "loyalty", label: "Fidelidade" },
                          { id: "tip", label: "Gorjeta" },
                        ] as const
                      ).map((chip) => (
                        <button
                          className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                            recordFilter === chip.id
                              ? "border-transparent bg-[var(--dc-brand)] text-white"
                              : "border-[var(--dc-border)] bg-[var(--dc-surface-muted)] text-[var(--dc-text-muted)]"
                          }`}
                          key={chip.id}
                          onClick={() => setRecordFilter(chip.id)}
                          type="button"
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <InlineMutationProgress
                    active={Boolean(cancelingRecordId)}
                    label="Cancelando atendimento..."
                  />

                  {filteredRecords.length === 0 ? (
                    <p className="m-0 py-6 text-center text-xs text-[var(--dc-text-muted)]">
                      {records.length === 0
                        ? "Nenhum atendimento nesta data."
                        : "Nenhum atendimento corresponde aos filtros."}
                    </p>
                  ) : (
                    <ul className="m-0 grid list-none gap-2.5 p-0">
                      {filteredRecords.map((record) => {
                        const isPackCut = Boolean(record.clientPackId);
                        const isLoyaltyReward = Boolean(record.isLoyaltyReward);
                        const tipCents = record.tipCents ?? 0;
                        const totalCents =
                          record.totalCents ?? record.priceCents + tipCents;
                        const tipWithDifferentMethod =
                          tipCents > 0 &&
                          record.tipPaymentMethod &&
                          (isPackCut ||
                            isLoyaltyReward ||
                            record.tipPaymentMethod !== record.paymentMethod)
                            ? record.tipPaymentMethod
                            : null;

                        return (
                          <li
                            className="grid gap-2 rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-3 text-xs"
                            key={record.id}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <strong className="block text-sm text-[var(--dc-text)]">
                                  {record.serviceName || "Serviço"}
                                </strong>
                                <span className="inline-flex flex-wrap items-center gap-1.5 text-[var(--dc-text-muted)]">
                                  {record.clientName && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--dc-text-secondary)]">
                                      <User size={12} />
                                      {record.clientName}
                                    </span>
                                  )}
                                  {record.createdBy
                                    ? `· ${record.createdBy.name}`
                                    : ""}
                                  {record.occurredAt
                                    ? `· ${formatDateTime(record.occurredAt)}`
                                    : ""}
                                </span>
                              </div>
                              <strong className="shrink-0 text-sm font-extrabold tabular-nums text-[var(--dc-text)]">
                                {isLoyaltyReward && tipCents === 0 ? (
                                  "Grátis"
                                ) : (
                                  <MoneyValue>
                                    {isAdminUser
                                      ? formatCurrency(totalCents)
                                      : formatCurrency(record.operatorShareCents)}
                                  </MoneyValue>
                                )}
                              </strong>
                            </div>

                            {(isPackCut ||
                              isLoyaltyReward ||
                              record.countsForLoyalty ||
                              tipCents > 0) && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isLoyaltyReward && (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--dc-warn-border)] bg-[var(--dc-warn-soft)] px-2 py-0.5 font-bold text-[var(--dc-warn)]">
                                    <Gift size={12} />
                                    Fidelidade · Grátis
                                  </span>
                                )}
                                {isPackCut && (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] px-2 py-0.5 font-bold text-[var(--dc-brand-text)]">
                                    <PackageCheck size={12} />
                                    Pacote
                                  </span>
                                )}
                                {!isPackCut &&
                                  !isLoyaltyReward &&
                                  record.countsForLoyalty && (
                                    <span className="rounded-md border border-[var(--dc-border-strong)] bg-[var(--dc-surface)] px-2 py-0.5 font-bold text-[var(--dc-brand-text)]">
                                      +1 fidelidade
                                    </span>
                                  )}
                                {tipCents > 0 && (
                                  <span className="rounded-md border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] px-2 py-0.5 font-bold text-[var(--dc-brand-text)]">
                                    +<MoneyValue>{formatCurrency(tipCents)}</MoneyValue>{" "}
                                    gorjeta
                                    {tipWithDifferentMethod
                                      ? ` (${paymentMethodLabel(tipWithDifferentMethod)})`
                                      : ""}
                                  </span>
                                )}
                              </div>
                            )}

                            {record.notes && (
                              <p className="m-0 text-xs text-[var(--dc-text-muted)]">
                                Obs.: {record.notes}
                              </p>
                            )}

                            <div className="flex items-center justify-between gap-2 border-t border-[var(--dc-border)] pt-2">
                              <span className="text-[var(--dc-text-muted)]">
                                {isLoyaltyReward ? (
                                  tipCents > 0 ? (
                                    `Gorjeta em ${paymentMethodLabel(record.tipPaymentMethod ?? record.paymentMethod)}`
                                  ) : (
                                    "Cortesia Fidelidade"
                                  )
                                ) : isPackCut ? (
                                  <>
                                    Recebido no pacote
                                    {!isAdminUser && (
                                      <>
                                        {" "}
                                        · Ref.:{" "}
                                        <MoneyValue>
                                          {formatCurrency(record.priceCents)}
                                        </MoneyValue>
                                      </>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    {paymentMethodLabel(record.paymentMethod)}
                                    {!isAdminUser && (
                                      <>
                                        {" "}
                                        · Bruto{" "}
                                        <MoneyValue>
                                          {formatCurrency(record.priceCents)}
                                        </MoneyValue>
                                      </>
                                    )}
                                  </>
                                )}
                              </span>
                              <button
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--dc-danger-border)] bg-[var(--dc-danger-soft)] px-2.5 py-1 text-xs font-bold text-[var(--dc-danger)] transition hover:opacity-85 disabled:opacity-50"
                                disabled={Boolean(cancelingRecordId)}
                                onClick={() =>
                                  setConfirmModal({
                                    kind: "cancel_service",
                                    record,
                                  })
                                }
                                type="button"
                              >
                                <RotateCcw size={12} />
                                <span>
                                  {cancelingRecordId === record.id
                                    ? "Cancelando..."
                                    : "Cancelar"}
                                </span>
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {moveTab === "products" && isAdminUser && (
                <div className="grid gap-3">
                  <InlineMutationProgress
                    active={Boolean(cancelingProductSaleId)}
                    label="Cancelando venda de produto..."
                  />
                  <ProductSalesList
                    cancelingSaleId={cancelingProductSaleId}
                    emptyMessage="Nenhuma venda de produto nesta data."
                    onCancelSale={(sale) =>
                      setConfirmModal({ kind: "cancel_product", sale })
                    }
                    role={role}
                    sales={productSales}
                  />
                </div>
              )}

              {moveTab === "summary" && (
                <div className="grid min-w-0 gap-3.5 sm:grid-cols-2">
                  <ReportList
                    emptyMessage="Nenhum serviço cadastrado."
                    icon={<Scissors aria-hidden="true" size={15} />}
                    items={serviceSummaries}
                    title="Resumo por serviço"
                    variant="inset"
                  />
                  <ReportList
                    emptyMessage="Nenhuma forma de pagamento."
                    icon={<Wallet aria-hidden="true" size={15} />}
                    items={paymentSummaries}
                    title="Resumo por pagamento"
                    variant="inset"
                  />
                  {isAdminUser && (
                    <>
                      <ReportList
                        emptyMessage="Nenhum produto vendido nesta data."
                        icon={<Tag aria-hidden="true" size={15} />}
                        items={productCategorySummaries}
                        title="Produtos por categoria"
                        variant="inset"
                      />
                      <ReportList
                        emptyMessage="Nenhum produto vendido nesta data."
                        icon={<ShoppingBag aria-hidden="true" size={15} />}
                        items={productSummaries}
                        title="Produtos vendidos"
                        variant="inset"
                      />
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* Custom In-App Confirmation Modals (replaces window.confirm) */}
      <AnimatePresence>
        {confirmModal.kind !== "none" && (
          <ModalOverlay
            ariaLabelledBy="daily-confirm-title"
            disabled={isActionBusy}
            maxWidthClass="max-w-[28rem]"
            onClose={() => {
              if (!isActionBusy) setConfirmModal({ kind: "none" });
            }}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[var(--dc-border)] px-5 pb-3 pt-4">
              <div>
                <p className="m-0 text-xs font-bold uppercase tracking-wider text-[var(--dc-brand-text)]">
                  {confirmModal.kind === "close_settlement"
                    ? "Fechamento de caixa"
                    : "Confirmar cancelamento"}
                </p>
                <h2
                  className="m-0 mt-0.5 text-lg font-bold text-[var(--dc-text)]"
                  id="daily-confirm-title"
                >
                  {confirmModal.kind === "close_settlement"
                    ? `Fechar dia ${formatIsoDate(date)}?`
                    : confirmModal.kind === "cancel_service"
                      ? `Cancelar "${confirmModal.record.serviceName || "Serviço"}"?`
                      : `Cancelar venda "${confirmModal.sale.productName}"?`}
                </h2>
              </div>
              <IconButton
                aria-label="Fechar"
                disabled={isActionBusy}
                icon={<X size={18} />}
                onClick={() => setConfirmModal({ kind: "none" })}
                type="button"
              />
            </div>

            <div className="grid gap-3 px-5 py-4 text-sm text-[var(--dc-text-secondary)]">
              {confirmModal.kind === "close_settlement" && displayedSettlement && (
                <>
                  <p className="m-0 text-xs leading-relaxed text-[var(--dc-text-muted)]">
                    Após o fechamento, os valores serão gravados como snapshot
                    histórico oficial e não serão alterados por mudanças
                    posteriores.
                  </p>
                  <div className="grid gap-2 rounded-xl border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] p-3.5 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-[var(--dc-text-muted)]">
                        Fica na barbearia (Admin)
                      </span>
                      <strong className="text-[var(--dc-brand-text)]">
                        <MoneyValue>
                          {formatCurrency(displayedSettlement.admin.totalDueCents)}
                        </MoneyValue>
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--dc-text-muted)]">
                        Repasse aos operadores
                      </span>
                      <strong className="text-[var(--dc-text)]">
                        <MoneyValue>
                          {formatCurrency(
                            displayedSettlement.dailyOperatorsTotalDueCents,
                          )}
                        </MoneyValue>
                      </strong>
                    </div>
                    {displayedSettlement.tipsCents > 0 && (
                      <div className="flex justify-between border-t border-[var(--dc-border)] pt-2">
                        <span className="text-[var(--dc-text-muted)]">
                          Gorjetas incluídas
                        </span>
                        <strong className="text-[var(--dc-text)]">
                          <MoneyValue>
                            {formatCurrency(displayedSettlement.tipsCents)}
                          </MoneyValue>
                        </strong>
                      </div>
                    )}
                  </div>
                </>
              )}

              {confirmModal.kind === "cancel_service" && (
                <p className="m-0 text-xs leading-relaxed text-[var(--dc-text-muted)]">
                  {confirmModal.record.isLoyaltyReward
                    ? "Este atendimento foi um resgate gratuito da Fidelidade (10 cortes). Ao cancelar, o corte gratuito voltará a ficar disponível (10/10) para o cliente."
                    : confirmModal.record.clientPackId
                      ? "Este atendimento foi realizado pelo Pacote Mensal. Ao cancelar, 1 corte será devolvido automaticamente ao saldo do pacote do cliente."
                      : confirmModal.record.countsForLoyalty
                        ? "O atendimento será cancelado, desconsiderado nos relatórios e a contagem de fidelidade do cliente será recalculada."
                        : "O atendimento será cancelado e desconsiderado nos relatórios."}
                </p>
              )}

              {confirmModal.kind === "cancel_product" && (
                <p className="m-0 text-xs leading-relaxed text-[var(--dc-text-muted)]">
                  A venda de{" "}
                  <strong className="text-[var(--dc-text)]">
                    {confirmModal.sale.quantity}× {confirmModal.sale.productName}
                  </strong>{" "}
                  (
                  <MoneyValue>
                    {formatCurrency(confirmModal.sale.totalCents)}
                  </MoneyValue>
                  ) será
                  cancelada e desconsiderada nos relatórios.
                </p>
              )}

              <InlineMutationProgress
                active={isActionBusy}
                label={
                  confirmModal.kind === "close_settlement"
                    ? "Fechando caixa..."
                    : "Cancelando registro..."
                }
              />
            </div>

            <div className="grid grid-cols-[auto_1fr] gap-2.5 border-t border-[var(--dc-border)] px-5 pb-4 pt-3">
              <Button
                className="!min-h-10 h-10 px-4 text-xs"
                disabled={isActionBusy}
                onClick={() => setConfirmModal({ kind: "none" })}
                type="button"
                variant="secondary"
              >
                Voltar
              </Button>
              <Button
                className="!min-h-10 h-10 text-xs"
                disabled={isActionBusy}
                onClick={() => {
                  if (confirmModal.kind === "close_settlement") {
                    void executeCloseSettlement();
                  } else if (confirmModal.kind === "cancel_service") {
                    void executeCancelServiceRecord(confirmModal.record);
                  } else if (confirmModal.kind === "cancel_product") {
                    void executeCancelProductSale(confirmModal.sale);
                  }
                }}
                type="button"
                variant={
                  confirmModal.kind === "close_settlement"
                    ? "primary"
                    : "danger"
                }
              >
                {confirmModal.kind === "close_settlement"
                  ? settlementSubmitting
                    ? "Fechando..."
                    : "Confirmar fechamento"
                  : isActionBusy
                    ? "Cancelando..."
                    : "Confirmar cancelamento"}
              </Button>
            </div>
          </ModalOverlay>
        )}
      </AnimatePresence>
    </div>
  );
}
