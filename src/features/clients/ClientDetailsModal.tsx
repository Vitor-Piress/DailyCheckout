import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Gift,
  PackagePlus,
  Phone,
  Scissors,
  X,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { invalidateClientQueries } from "../../api/clientInvalidation";
import {
  cancelClientPack,
  cancelServiceRecord,
  createServiceRecord,
  getClient,
  getClientPack,
  listClientPacks,
  listClientServiceRecords,
} from "../../api/dailyCheckoutApi";
import { queryKeys, useQueryScope } from "../../api/queryClient";
import type {
  Client,
  ClientPackDetail,
  ClientServiceRecordItem,
  ClientServiceRecordsFilterType,
  PaymentMethod,
} from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { Button } from "../../components/ui/Button";
import { FeedbackMessage } from "../../components/ui/FeedbackMessage";
import { IconButton } from "../../components/ui/IconButton";
import { ModalOverlay } from "../../components/ui/ModalOverlay";
import { InlineMutationProgress } from "../../components/ui/ProgressBar";
import { getApiErrorMessage } from "../../lib/errors";
import {
  formatCpf,
  formatCurrency,
  formatDayMonthSaoPaulo,
  formatPhone,
} from "../../lib/formatters";
import { ClientPacksTab } from "./ClientPacksTab";
import { ClientServiceHistoryTab } from "./ClientServiceHistoryTab";
import { LoyaltyRedeemFields } from "./LoyaltyRedeemFields";
import { LoyaltyStampGrid } from "./LoyaltyStampGrid";
import {
  formatLoyaltyRemainingLabel,
  getClientLoyalty,
  getOptionalTipError,
} from "./loyaltyUtils";

const SERVICE_RECORDS_PAGE_LIMIT = 20;

type DetailsTab = "services" | "packs";

function pickPreferredPackId(
  list: ClientPackDetail[],
  preferredPackId?: string,
  activePackId?: string,
): string {
  if (preferredPackId && list.some((item) => item.id === preferredPackId)) {
    return preferredPackId;
  }
  if (activePackId && list.some((item) => item.id === activePackId)) {
    return activePackId;
  }
  return list.find((item) => item.status === "active")?.id ?? list[0]?.id ?? "";
}

export function ClientDetailsModal({
  client,
  onClose,
  onClientUpdated,
  onRequestRenew,
}: {
  client: Client;
  onClose: () => void;
  onClientUpdated: (updatedClient: Client) => void;
  onRequestRenew?: (client: Client) => void;
}) {
  const { role } = useAuth();
  const scope = useQueryScope();
  const [activeTab, setActiveTab] = useState<DetailsTab>("services");

  const [filterType, setFilterType] =
    useState<ClientServiceRecordsFilterType>("all");
  const [includeCanceled, setIncludeCanceled] = useState(false);
  const [serviceErrorDismissed, setServiceErrorDismissed] = useState(false);
  const [serviceLoadMoreErrorDismissed, setServiceLoadMoreErrorDismissed] =
    useState(false);

  const [selectedPackId, setSelectedPackId] = useState<string>(
    client.activePack?.id ?? "",
  );
  const [packsErrorDismissed, setPacksErrorDismissed] = useState(false);
  const [packDetailErrorDismissed, setPackDetailErrorDismissed] =
    useState(false);

  const [redeemingPackCut, setRedeemingPackCut] = useState(false);
  const [redeemingLoyaltyCut, setRedeemingLoyaltyCut] = useState(false);
  const [redeemLoyaltyOpen, setRedeemLoyaltyOpen] = useState(false);
  const [loyaltyIncludeTip, setLoyaltyIncludeTip] = useState(false);
  const [loyaltyTipCents, setLoyaltyTipCents] = useState(0);
  const [loyaltyTipTouched, setLoyaltyTipTouched] = useState(false);
  const [loyaltyTipPaymentMethod, setLoyaltyTipPaymentMethod] =
    useState<PaymentMethod>("pix");
  const [loyaltyNotes, setLoyaltyNotes] = useState("");
  const [cancelingRecordId, setCancelingRecordId] = useState<string | null>(
    null,
  );
  const [cancelingPack, setCancelingPack] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const onClientUpdatedRef = useRef(onClientUpdated);
  const loyaltyTipInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    onClientUpdatedRef.current = onClientUpdated;
  }, [onClientUpdated]);

  const clientQuery = useQuery({
    queryKey: queryKeys.client(scope, client.id),
    queryFn: () => getClient(client.id),
    initialData: client,
    initialDataUpdatedAt: 0,
    staleTime: 30_000,
  });

  const currentClient = clientQuery.data ?? client;

  useEffect(() => {
    if (clientQuery.data) {
      onClientUpdatedRef.current(clientQuery.data);
    }
  }, [clientQuery.data]);

  const packsQuery = useQuery({
    queryKey: queryKeys.clientPacks(scope, client.id),
    queryFn: () => listClientPacks(client.id),
    staleTime: 30_000,
  });

  const packs = packsQuery.data ?? [];
  const packsLoading = packsQuery.isPending;
  const packsError =
    !packsErrorDismissed && packsQuery.error
      ? getApiErrorMessage(
          packsQuery.error,
          "Não foi possível carregar o histórico de pacotes do cliente.",
        )
      : null;

  const effectiveSelectedPackId = pickPreferredPackId(
    packs,
    selectedPackId,
    currentClient.activePack?.id,
  );
  const selectedPackFromList =
    packs.find((item) => item.id === effectiveSelectedPackId) ?? null;

  const needsDetailFallback =
    Boolean(effectiveSelectedPackId) &&
    selectedPackFromList !== null &&
    !Array.isArray(selectedPackFromList.consumptions);

  const packDetailQuery = useQuery({
    queryKey: ["client-pack-detail", scope, effectiveSelectedPackId],
    queryFn: () => getClientPack(effectiveSelectedPackId),
    enabled: needsDetailFallback,
    staleTime: 30_000,
  });

  const selectedPackDetail = needsDetailFallback
    ? (packDetailQuery.data ?? selectedPackFromList)
    : selectedPackFromList;
  const loadingPackDetail = needsDetailFallback && packDetailQuery.isPending;
  const packDetailError =
    needsDetailFallback && !packDetailErrorDismissed && packDetailQuery.error
      ? getApiErrorMessage(
          packDetailQuery.error,
          "Não foi possível carregar os detalhes deste pacote.",
        )
      : null;

  const serviceRecordsQuery = useInfiniteQuery({
    queryKey: queryKeys.clientServiceRecords(scope, client.id, {
      type: filterType,
      includeCanceled,
      limit: SERVICE_RECORDS_PAGE_LIMIT,
      offset: 0,
    }),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      listClientServiceRecords(client.id, {
        type: filterType,
        includeCanceled,
        limit: SERVICE_RECORDS_PAGE_LIMIT,
        offset: pageParam,
      }),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    staleTime: 30_000,
  });

  const servicePages = serviceRecordsQuery.data?.pages ?? [];
  const summary =
    servicePages[servicePages.length - 1]?.summary ??
    servicePages[0]?.summary ??
    null;
  const serviceTotal = servicePages[0]?.total ?? 0;
  const serviceItems: ClientServiceRecordItem[] = (() => {
    const seen = new Set<string>();
    const merged: ClientServiceRecordItem[] = [];
    for (const page of servicePages) {
      for (const item of page.items) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
    }
    return merged;
  })();

  const serviceLoading = serviceRecordsQuery.isPending;
  const serviceLoadingMore = serviceRecordsQuery.isFetchingNextPage;
  const serviceError =
    !serviceErrorDismissed && serviceRecordsQuery.isError && !serviceLoadingMore
      ? getApiErrorMessage(
          serviceRecordsQuery.error,
          "Não foi possível carregar o histórico de atendimentos.",
        )
      : null;
  const serviceLoadMoreError =
    !serviceLoadMoreErrorDismissed &&
    serviceRecordsQuery.isFetchNextPageError &&
    serviceRecordsQuery.error
      ? getApiErrorMessage(
          serviceRecordsQuery.error,
          "Não foi possível carregar mais atendimentos.",
        )
      : null;

  async function refreshAllAfterMutation(
    preferredPackId?: string,
  ): Promise<{ client: Client; clientRefreshed: boolean }> {
    if (preferredPackId) {
      setSelectedPackId(preferredPackId);
    }
    invalidateClientQueries(client.id);
    const [clientResult] = await Promise.allSettled([
      clientQuery.refetch(),
      serviceRecordsQuery.refetch(),
      packsQuery.refetch(),
    ]);

    if (clientResult.status === "fulfilled" && clientResult.value.data) {
      return { client: clientResult.value.data, clientRefreshed: true };
    }
    return { client: currentClient, clientRefreshed: false };
  }

  function handleFilterTypeChange(nextType: ClientServiceRecordsFilterType) {
    if (nextType === filterType) return;
    setServiceErrorDismissed(false);
    setServiceLoadMoreErrorDismissed(false);
    setFilterType(nextType);
  }

  function handleToggleIncludeCanceled(checked: boolean) {
    setServiceErrorDismissed(false);
    setServiceLoadMoreErrorDismissed(false);
    setIncludeCanceled(checked);
  }

  function handleRetryServiceRecords() {
    setServiceErrorDismissed(false);
    setServiceLoadMoreErrorDismissed(false);
    void serviceRecordsQuery.refetch();
  }

  function handleRetryPacks() {
    setPacksErrorDismissed(false);
    setPackDetailErrorDismissed(false);
    void packsQuery.refetch();
  }

  async function handleLoadMoreRecords() {
    if (serviceLoadingMore || serviceLoading || serviceItems.length >= serviceTotal) {
      return;
    }
    setServiceLoadMoreErrorDismissed(false);
    await serviceRecordsQuery.fetchNextPage();
  }

  function handleSelectPack(packId: string) {
    setSelectedPackId(packId);
    setPackDetailErrorDismissed(false);
  }

  async function handleQuickRedeemCut() {
    const activePack = currentClient.activePack;
    if (
      !activePack ||
      activePack.status !== "active" ||
      activePack.remainingCuts <= 0 ||
      redeemingPackCut ||
      redeemingLoyaltyCut ||
      Boolean(cancelingRecordId) ||
      cancelingPack
    ) {
      return;
    }

    setRedeemingPackCut(true);
    setActionError(null);
    setActionFeedback(null);
    try {
      const record = await createServiceRecord({
        clientId: currentClient.id,
        useActivePack: true,
      });

      const { client: refreshedClient, clientRefreshed } =
        await refreshAllAfterMutation(activePack.id);
      let effectiveClient = refreshedClient;
      if (!clientRefreshed) {
        effectiveClient = {
          ...currentClient,
          activePack: record.packSummary
            ? {
                ...activePack,
                ...record.packSummary,
              }
            : {
                ...activePack,
                usedCuts: activePack.usedCuts + 1,
                remainingCuts: Math.max(0, activePack.remainingCuts - 1),
                status:
                  activePack.remainingCuts - 1 <= 0 ? "exhausted" : "active",
                needsRenewal: activePack.remainingCuts - 1 <= 0,
              },
        };
        onClientUpdatedRef.current(effectiveClient);
      }

      const packSummary = record.packSummary ?? effectiveClient.activePack;
      const shareText =
        role === "daily_operator"
          ? ` · Minha parte: ${formatCurrency(record.operatorShareCents)}`
          : "";

      if (packSummary?.needsRenewal || packSummary?.remainingCuts === 0) {
        setActionFeedback(
          `Último corte do pacote descontado! Cliente precisa renovar.${shareText}`,
        );
      } else if (packSummary) {
        setActionFeedback(
          `Corte descontado! Restam ${packSummary.remainingCuts} de ${packSummary.totalCuts} cortes.${shareText}`,
        );
      } else {
        setActionFeedback(`Corte do pacote registrado com sucesso!${shareText}`);
      }
    } catch (cause: unknown) {
      setActionError(
        getApiErrorMessage(
          cause,
          "Não foi possível descontar o corte do pacote.",
        ),
      );
    } finally {
      setRedeemingPackCut(false);
    }
  }

  function resetLoyaltyRedeemInputs() {
    setLoyaltyIncludeTip(false);
    setLoyaltyTipCents(0);
    setLoyaltyTipTouched(false);
    setLoyaltyTipPaymentMethod("pix");
    setLoyaltyNotes("");
  }

  function handleToggleLoyaltyTip(checked: boolean) {
    setLoyaltyIncludeTip(checked);
    setLoyaltyTipTouched(false);
    if (actionError) setActionError(null);
    if (!checked) {
      setLoyaltyTipCents(0);
      return;
    }
    window.requestAnimationFrame(() => {
      loyaltyTipInputRef.current?.focus();
    });
  }

  async function handleConfirmLoyaltyRedeem() {
    const currentLoyalty = getClientLoyalty(currentClient);
    if (
      !currentLoyalty.freeCutAvailable ||
      redeemingLoyaltyCut ||
      redeemingPackCut ||
      Boolean(cancelingRecordId) ||
      cancelingPack
    ) {
      return;
    }

    const tipValidationError = getOptionalTipError(
      loyaltyIncludeTip,
      loyaltyTipCents,
    );
    if (tipValidationError) {
      setLoyaltyTipTouched(true);
      setActionError(tipValidationError);
      return;
    }

    setRedeemingLoyaltyCut(true);
    setActionError(null);
    setActionFeedback(null);
    try {
      const record = await createServiceRecord({
        clientId: currentClient.id,
        useLoyaltyReward: true,
        ...(loyaltyIncludeTip
          ? {
              tipCents: Math.trunc(loyaltyTipCents),
              tipPaymentMethod: loyaltyTipPaymentMethod,
            }
          : {}),
        ...(loyaltyNotes.trim() ? { notes: loyaltyNotes.trim() } : {}),
      });

      const { clientRefreshed } = await refreshAllAfterMutation(
        effectiveSelectedPackId,
      );
      if (!clientRefreshed) {
        const updatedClient: Client = {
          ...currentClient,
          loyalty: record.loyaltySummary ?? {
            currentCuts: 0,
            targetCuts: currentLoyalty.targetCuts,
            remainingCuts: currentLoyalty.targetCuts,
            freeCutAvailable: false,
            totalRewardsRedeemed: currentLoyalty.totalRewardsRedeemed + 1,
          },
        };
        onClientUpdatedRef.current(updatedClient);
      }

      setRedeemLoyaltyOpen(false);
      resetLoyaltyRedeemInputs();

      const shareText =
        role === "daily_operator"
          ? ` · Minha parte: ${formatCurrency(record.operatorShareCents)}`
          : "";
      setActionFeedback(
        `Corte gratuito de fidelidade resgatado! Contador reiniciado para 0/${currentLoyalty.targetCuts}.${shareText}`,
      );
    } catch (cause: unknown) {
      setActionError(
        getApiErrorMessage(
          cause,
          "Não foi possível resgatar o corte gratuito de fidelidade.",
        ),
      );
    } finally {
      setRedeemingLoyaltyCut(false);
    }
  }

  async function handleCancelRecord(
    recordId: string,
    options: {
      isPackCut: boolean;
      isLoyaltyReward?: boolean;
      countsForLoyalty?: boolean;
      serviceName: string;
    },
  ) {
    if (
      redeemingPackCut ||
      redeemingLoyaltyCut ||
      cancelingRecordId ||
      cancelingPack
    ) {
      return;
    }

    const {
      isPackCut,
      isLoyaltyReward = false,
      countsForLoyalty = false,
      serviceName,
    } = options;

    const confirmMessage = isLoyaltyReward
      ? `Confirma o estorno deste corte gratuito de fidelidade (${serviceName})?\n\nO prêmio de 10/10 voltará a ficar disponível para o cliente e o resgate será removido dos relatórios.`
      : isPackCut
        ? `Confirma o cancelamento deste corte (${serviceName}) do pacote?\n\nO saldo de 1 corte será devolvido automaticamente ao pacote do cliente.`
        : countsForLoyalty
          ? `Confirma o cancelamento do atendimento "${serviceName}"?\n\nO atendimento será cancelado, desconsiderado nos relatórios e a contagem de fidelidade do cliente será recalculada.`
          : `Confirma o cancelamento do atendimento "${serviceName}"?\n\nO atendimento será cancelado e desconsiderado no histórico e relatórios.`;

    const confirmed = window.confirm(confirmMessage);
    if (!confirmed) return;

    setCancelingRecordId(recordId);
    setActionError(null);
    setActionFeedback(null);
    try {
      const cancelResponse = await cancelServiceRecord(
        recordId,
        isLoyaltyReward
          ? "Estorno de cortesia fidelidade no detalhe do cliente"
          : isPackCut
            ? "Cancelado na fiscalização do cliente"
            : "Cancelado no histórico do cliente",
        currentClient.id,
      );

      const { clientRefreshed } = await refreshAllAfterMutation(
        effectiveSelectedPackId,
      );
      if (
        !clientRefreshed &&
        cancelResponse &&
        typeof cancelResponse === "object" &&
        "loyaltySummary" in cancelResponse &&
        cancelResponse.loyaltySummary
      ) {
        const nextClient: Client = {
          ...currentClient,
          loyalty: cancelResponse.loyaltySummary,
        };
        onClientUpdatedRef.current(nextClient);
      }

      setActionFeedback(
        isLoyaltyReward
          ? "Resgate de fidelidade estornado — corte gratuito disponível novamente (10/10)."
          : isPackCut
            ? "Corte cancelado e 1 crédito devolvido ao pacote."
            : "Atendimento cancelado com sucesso.",
      );
    } catch (cause: unknown) {
      setActionError(
        getApiErrorMessage(
          cause,
          "Não foi possível cancelar o atendimento selecionado.",
        ),
      );
    } finally {
      setCancelingRecordId(null);
    }
  }

  async function handleCancelPack(pack: ClientPackDetail) {
    if (redeemingPackCut || cancelingRecordId || cancelingPack) {
      return;
    }

    const confirmed = window.confirm(
      `Confirma o cancelamento do pacote "${pack.planName}" de ${currentClient.name}?`,
    );
    if (!confirmed) return;

    setCancelingPack(true);
    setActionError(null);
    setActionFeedback(null);
    try {
      await cancelClientPack(
        pack.id,
        "Cancelado pelo operador",
        currentClient.id,
      );

      await refreshAllAfterMutation(pack.id);
      setActionFeedback("Pacote cancelado com sucesso.");
    } catch (cause: unknown) {
      setActionError(
        getApiErrorMessage(cause, "Não foi possível cancelar o pacote."),
      );
    } finally {
      setCancelingPack(false);
    }
  }

  const activePack = currentClient.activePack;
  const loyalty = getClientLoyalty(currentClient);
  const hasActivePack =
    activePack?.status === "active" && activePack.remainingCuts > 0;
  const isExhaustedPack =
    activePack !== null &&
    !hasActivePack &&
    (activePack.status === "exhausted" ||
      activePack.needsRenewal === true ||
      activePack.remainingCuts <= 0);
  const activePackProgress =
    activePack && activePack.totalCuts > 0
      ? Math.min(
          100,
          Math.round((activePack.usedCuts / activePack.totalCuts) * 100),
        )
      : 0;
  const busyMutating =
    redeemingPackCut ||
    redeemingLoyaltyCut ||
    Boolean(cancelingRecordId) ||
    cancelingPack;

  return (
    <ModalOverlay
      disabled={busyMutating}
      maxWidthClass="max-w-[38rem]"
      onClose={onClose}
      sheetClassName="min-h-[82dvh] sm:min-h-[34rem]"
    >
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#e8eee9] px-4 pt-4 pb-3.5 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8f2ea] text-[#2f6840]">
            <ClipboardCheck size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
              Detalhes & Histórico
            </p>
            <h2 className="m-0 truncate text-lg font-bold text-[#17211b]">
              {currentClient.name}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#617067]">
              <span className="inline-flex items-center gap-1 font-semibold text-[#34443a]">
                <Phone className="text-[#4a7957]" size={12} />
                {formatPhone(currentClient.phone)}
              </span>
              {currentClient.cpf && (
                <span>CPF: {formatCpf(currentClient.cpf)}</span>
              )}
            </div>
          </div>
        </div>

        <IconButton
          aria-label="Fechar"
          className="shrink-0"
          disabled={busyMutating}
          icon={<X size={18} />}
          onClick={onClose}
          type="button"
        />
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3.5 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
        {actionFeedback && (
          <div className="shrink-0 min-w-0">
            <FeedbackMessage
              message={actionFeedback}
              onClose={() => setActionFeedback(null)}
            />
          </div>
        )}

        {actionError && (
          <div className="shrink-0 min-w-0">
            <FeedbackMessage
              message={actionError}
              onClose={() => setActionError(null)}
              variant="error"
            />
          </div>
        )}

        <InlineMutationProgress
          active={busyMutating}
          className="shrink-0"
          label={
            redeemingPackCut
              ? "Registrando corte do pacote..."
              : redeemingLoyaltyCut
                ? "Resgatando corte fidelidade..."
                : cancelingPack
                  ? "Cancelando pacote..."
                  : "Cancelando registro..."
          }
        />

        <InlineMutationProgress
          active={!busyMutating && serviceLoading && !summary}
          className="shrink-0"
          label="Carregando resumo e histórico do cliente..."
        />

        {/* 1. Faixa de Resumo Rápido */}
        <div
          aria-label="Resumo rápido de atendimentos"
          className="grid shrink-0 min-w-0 grid-cols-2 gap-2 sm:grid-cols-5"
        >
          <div className="min-w-0 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] px-3 py-2">
            <span className="block truncate text-[11px] font-bold tracking-[0.04em] text-[#617067] uppercase">
              Atendimentos
            </span>
            {serviceLoading && !summary ? (
              <span className="mt-1 block h-5 w-10 animate-pulse rounded bg-[#dce5dd]" />
            ) : (
              <strong className="text-base font-extrabold text-[#17211b]">
                {summary ? summary.totalServicesCount : "—"}
              </strong>
            )}
          </div>

          <div className="min-w-0 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] px-3 py-2">
            <span className="block truncate text-[11px] font-bold tracking-[0.04em] text-[#617067] uppercase">
              Avulsos
            </span>
            {serviceLoading && !summary ? (
              <span className="mt-1 block h-5 w-10 animate-pulse rounded bg-[#dce5dd]" />
            ) : (
              <strong className="text-base font-extrabold text-[#17211b]">
                {summary ? summary.standaloneServicesCount : "—"}
              </strong>
            )}
          </div>

          <div className="min-w-0 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] px-3 py-2">
            <span className="block truncate text-[11px] font-bold tracking-[0.04em] text-[#617067] uppercase">
              Via pacote
            </span>
            {serviceLoading && !summary ? (
              <span className="mt-1 block h-5 w-10 animate-pulse rounded bg-[#dce5dd]" />
            ) : (
              <strong className="text-base font-extrabold text-[#2f6840]">
                {summary ? summary.packServicesCount : "—"}
              </strong>
            )}
          </div>

          <div className="min-w-0 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] px-3 py-2">
            <span className="block truncate text-[11px] font-bold tracking-[0.04em] text-[#617067] uppercase">
              Fidelidade
            </span>
            {serviceLoading && !summary ? (
              <span className="mt-1 block h-5 w-10 animate-pulse rounded bg-[#dce5dd]" />
            ) : (
              <strong className="text-base font-extrabold text-[#805d12]">
                {summary ? (summary.loyaltyServicesCount ?? 0) : "—"}
              </strong>
            )}
          </div>

          <div className="col-span-2 flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] px-3 py-2 sm:col-span-1 sm:block">
            <span className="block text-[11px] font-bold tracking-[0.04em] text-[#617067] uppercase">
              Última visita
            </span>
            {serviceLoading && !summary ? (
              <span className="mt-1 block h-5 w-14 animate-pulse rounded bg-[#dce5dd]" />
            ) : (
              <strong className="text-base font-extrabold text-[#17211b]">
                {summary ? formatDayMonthSaoPaulo(summary.lastServiceAt) : "—"}
              </strong>
            )}
          </div>
        </div>

        {/* Card de Programa de Fidelidade */}
        <div
          className={`grid shrink-0 min-w-0 gap-2.5 rounded-xl border p-3.5 ${
            loyalty.freeCutAvailable
              ? "border-[#ead9a6] bg-[#fff9e8]"
              : "border-[#dce5dd] bg-[#f5f7f4]"
          }`}
        >
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <div
              className={`flex min-w-0 items-center gap-1.5 text-sm font-extrabold ${
                loyalty.freeCutAvailable ? "text-[#805d12]" : "text-[#23372a]"
              }`}
            >
              <Gift className="shrink-0" size={17} />
              <span>Programa de Fidelidade</span>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap ${
                loyalty.freeCutAvailable
                  ? "bg-[#805d12] text-white"
                  : "border border-[#dce5dd] bg-white text-[#2f6840]"
              }`}
            >
              {loyalty.currentCuts}/{loyalty.targetCuts} cortes
            </span>
          </div>

          <LoyaltyStampGrid
            loyalty={loyalty}
            showHeader={false}
            variant="detailed"
          />

          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs">
            <span
              className={`font-bold ${
                loyalty.freeCutAvailable ? "text-[#805d12]" : "text-[#23372a]"
              }`}
            >
              {formatLoyaltyRemainingLabel(loyalty)}
            </span>
            <span className="font-medium text-[#617067]">
              Prêmios já resgatados:{" "}
              <strong className="text-[#17211b]">
                {loyalty.totalRewardsRedeemed}
              </strong>
            </span>
          </div>

          <p className="m-0 text-[11px] leading-snug text-[#617067]">
            Válido em Corte Masculino e Cabelo e Barba avulsos (não
            cumulativo).
          </p>

          {loyalty.freeCutAvailable && (
            <>
              {!redeemLoyaltyOpen && (
                <Button
                  className="!min-h-10 h-10 flex w-full items-center justify-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap sm:w-auto sm:justify-self-end"
                  disabled={busyMutating}
                  onClick={() => {
                    resetLoyaltyRedeemInputs();
                    setRedeemLoyaltyOpen(true);
                  }}
                  type="button"
                >
                  <Gift size={15} />
                  <span>Resgatar Corte Grátis</span>
                </Button>
              )}

              <AnimatePresence initial={false}>
                {redeemLoyaltyOpen && (
                  <m.div
                    animate={{ height: "auto", opacity: 1 }}
                    className="shrink-0 overflow-hidden"
                    exit={{ height: 0, opacity: 0 }}
                    initial={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                  >
                    <div className="grid gap-3 rounded-xl border border-[#ead9a6] bg-white p-3">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#805d12]">
                        <span>Confirmar Corte Masculino Grátis (R$ 0,00)</span>
                      </div>

                      <LoyaltyRedeemFields
                        compact
                        disabled={busyMutating}
                        includeTip={loyaltyIncludeTip}
                        notes={loyaltyNotes}
                        onChangeNotes={setLoyaltyNotes}
                        onChangeTipCents={(cents) => {
                          setLoyaltyTipCents(cents);
                          setLoyaltyTipTouched(true);
                          if (actionError) setActionError(null);
                        }}
                        onChangeTipPaymentMethod={setLoyaltyTipPaymentMethod}
                        onToggleIncludeTip={handleToggleLoyaltyTip}
                        radioGroupName={`details-loyalty-tip-${currentClient.id}`}
                        tipCents={loyaltyTipCents}
                        tipInputRef={loyaltyTipInputRef}
                        tipPaymentMethod={loyaltyTipPaymentMethod}
                        tipTouched={loyaltyTipTouched}
                      />

                      <div className="grid grid-cols-[auto_1fr] gap-2">
                        <Button
                          className="!min-h-10 h-10 px-3 text-xs whitespace-nowrap"
                          disabled={busyMutating}
                          onClick={() => {
                            setRedeemLoyaltyOpen(false);
                            resetLoyaltyRedeemInputs();
                          }}
                          type="button"
                          variant="secondary"
                        >
                          Cancelar
                        </Button>
                        <Button
                          className="!min-h-10 h-10 text-xs whitespace-nowrap"
                          disabled={busyMutating}
                          onClick={() => void handleConfirmLoyaltyRedeem()}
                          type="button"
                        >
                          {redeemingLoyaltyCut
                            ? "Resgatando..."
                            : "Confirmar Resgate Grátis"}
                        </Button>
                      </div>
                    </div>
                  </m.div>
                )}
              </AnimatePresence>
            </>
          )}
        </div>

        {/* 2. Card de Pacote Ativo (quando aplicável) */}
        {hasActivePack && activePack && (
          <div className="grid shrink-0 min-w-0 gap-2.5 rounded-xl border border-[#9fc2a7] bg-[#e8f2ea] p-3.5">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 text-sm font-extrabold text-[#245c35]">
                <CheckCircle2 className="shrink-0" size={17} />
                <span className="truncate">{activePack.planName}</span>
              </div>
              <span className="shrink-0 rounded-full bg-[#2f6840] px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-white">
                {activePack.usedCuts}/{activePack.totalCuts} cortes
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-[#c9dfcd]">
              <div
                className="h-full rounded-full bg-[#2f6840] transition-all duration-300"
                style={{ width: `${activePackProgress}%` }}
              />
            </div>

            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs font-bold text-[#23372a]">
                Restam {activePack.remainingCuts}{" "}
                {activePack.remainingCuts === 1 ? "corte" : "cortes"} no saldo
              </span>
              <Button
                className="!min-h-10 h-10 flex w-full items-center justify-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap sm:w-auto"
                disabled={busyMutating}
                onClick={() => void handleQuickRedeemCut()}
                type="button"
              >
                <Scissors size={15} />
                <span>
                  {redeemingPackCut
                    ? "Descontando corte..."
                    : "Descontar 1 Corte"}
                </span>
              </Button>
            </div>
          </div>
        )}

        {isExhaustedPack && activePack && (
          <div className="grid shrink-0 min-w-0 gap-2.5 rounded-xl border border-[#ead9a6] bg-[#fff4d6] p-3.5">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-extrabold text-[#805d12]">
                <AlertTriangle className="shrink-0" size={17} />
                <span className="truncate">{activePack.planName} · Esgotado</span>
              </span>
              <span className="shrink-0 rounded-full bg-[#805d12] px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-white">
                {activePack.usedCuts}/{activePack.totalCuts} cortes
              </span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#6e4f0e]">
                Todos os cortes deste pacote foram utilizados.
              </span>
              {onRequestRenew && (
                <Button
                  className="!min-h-10 h-10 flex w-full items-center justify-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap sm:w-auto"
                  disabled={busyMutating}
                  onClick={() => {
                    onClose();
                    onRequestRenew(currentClient);
                  }}
                  type="button"
                >
                  <PackagePlus size={15} />
                  <span>Renovar Pacote</span>
                </Button>
              )}
            </div>
          </div>
        )}

        {/* 3. Segmented Control / 2 Abas Compactas */}
        <div
          aria-label="Seções do histórico do cliente"
          className="grid shrink-0 min-w-0 grid-cols-2 gap-1 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] p-1"
          role="tablist"
        >
          {(
            [
              {
                id: "services",
                label: "Atendimentos",
                count: summary ? summary.totalServicesCount : null,
              },
              {
                id: "packs",
                label: "Pacotes",
                count: !packsLoading && !packsError ? packs.length : null,
              },
            ] as const
          ).map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                aria-selected={selected}
                className={`inline-flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold whitespace-nowrap transition-colors ${
                  selected
                    ? "bg-white text-[#2f6840] shadow-xs"
                    : "text-[#617067] hover:text-[#23372a]"
                }`}
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                role="tab"
                type="button"
              >
                <span className="truncate">{tab.label}</span>
                {tab.count !== null && (
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] leading-none ${
                      selected
                        ? "bg-[#e8f2ea] text-[#2f6840]"
                        : "bg-white/80 text-[#617067]"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="shrink-0 min-w-0">
          {activeTab === "services" ? (
            <ClientServiceHistoryTab
              cancelingRecordId={cancelingRecordId}
              disabledActions={busyMutating}
              error={serviceError}
              filterType={filterType}
              includeCanceled={includeCanceled}
              items={serviceItems}
              loadMoreError={serviceLoadMoreError}
              loading={serviceLoading}
              loadingMore={serviceLoadingMore}
              onCancelRecord={(item) =>
                void handleCancelRecord(item.id, {
                  isPackCut: item.isPackCut,
                  isLoyaltyReward: item.isLoyaltyReward,
                  countsForLoyalty: item.countsForLoyalty,
                  serviceName: item.serviceName,
                })
              }
              onDismissError={() => setServiceErrorDismissed(true)}
              onDismissLoadMoreError={() =>
                setServiceLoadMoreErrorDismissed(true)
              }
              onFilterTypeChange={handleFilterTypeChange}
              onLoadMore={() => void handleLoadMoreRecords()}
              onRetry={handleRetryServiceRecords}
              onToggleIncludeCanceled={handleToggleIncludeCanceled}
              summary={summary}
              total={serviceTotal}
            />
          ) : (
            <ClientPacksTab
              cancelingCutId={cancelingRecordId}
              cancelingPack={cancelingPack}
              detailError={packDetailError}
              disabledActions={busyMutating}
              error={packsError}
              loading={packsLoading}
              loadingDetail={loadingPackDetail}
              onCancelConsumption={(consumptionId) =>
                void handleCancelRecord(consumptionId, {
                  isPackCut: true,
                  serviceName: "Corte Masculino",
                })
              }
              onCancelPack={(pack) => void handleCancelPack(pack)}
              onDismissDetailError={() => setPackDetailErrorDismissed(true)}
              onDismissError={() => setPacksErrorDismissed(true)}
              onRequestNewPack={
                onRequestRenew
                  ? () => {
                      onClose();
                      onRequestRenew(currentClient);
                    }
                  : undefined
              }
              onRetry={handleRetryPacks}
              onSelectPack={handleSelectPack}
              packs={packs}
              selectedPackDetail={selectedPackDetail}
              selectedPackId={effectiveSelectedPackId}
            />
          )}
        </div>
      </div>

      <div className="flex shrink-0 justify-end border-t border-[#e8eee9] bg-[#f5f7f4] px-4 py-3 sm:px-5">
        <Button
          className="!min-h-10 h-10 px-4 py-2 text-sm whitespace-nowrap"
          disabled={busyMutating}
          onClick={onClose}
          type="button"
          variant="secondary"
        >
          Fechar
        </Button>
      </div>
    </ModalOverlay>
  );
}
