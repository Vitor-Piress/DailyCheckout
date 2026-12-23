import {
  AlertCircle,
  CalendarDays,
  Scissors,
  ShoppingBag,
  X,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, LayoutGroup } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  createServiceRecord,
  getClient,
  getDailyReport,
  listServiceTypes,
} from "../../api/dailyCheckoutApi";
import { queryKeys, useQueryScope } from "../../api/queryClient";
import type {
  Client,
  ClientPackDetail,
  CreateServiceRecordInput,
  PaymentMethod,
  ServiceType,
} from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { IconButton } from "../../components/ui/IconButton";
import { Button } from "../../components/ui/Button";
import { CurrencyInput } from "../../components/ui/CurrencyInput";
import { EmptyState } from "../../components/ui/EmptyState";
import { LoadingMessage } from "../../components/ui/LoadingMessage";
import { ModalOverlay } from "../../components/ui/ModalOverlay";
import {
  NavActivePill,
  NavAnimatedIcon,
} from "../../components/ui/NavActivePill";
import { InlineMutationProgress } from "../../components/ui/ProgressBar";
import { getApiErrorMessage } from "../../lib/errors";
import {
  formatCurrency,
  getCurrentSaoPauloDateTime,
  getToday,
  paymentMethodLabel,
} from "../../lib/formatters";
import { ClientDetailsModal } from "../clients/ClientDetailsModal";
import { ClientRegistrationModal } from "../clients/ClientRegistrationModal";
import { PackPurchaseModal } from "../clients/PackPurchaseModal";
import {
  getClientLoyalty,
  isLoyaltyEligibleServiceName,
} from "../clients/loyaltyUtils";
import { ClientQuickPicker } from "./ClientQuickPicker";
import { PaymentMethodSelector } from "./PaymentMethodSelector";
import { ProductQuickSaleSection } from "./ProductQuickSaleSection";
import { ServiceBadge } from "./ServiceBadge";
import { ServiceSelector } from "./ServiceSelector";

const MIN_TIP_CENTS = 1;
const MAX_TIP_CENTS = 50_000;

function LiveDateTimeBadge() {
  const [clock, setClock] = useState(getCurrentSaoPauloDateTime);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      const next = getCurrentSaoPauloDateTime();
      setClock((current) =>
        current.time === next.time && current.fullDate === next.fullDate
          ? current
          : next,
      );
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div
      aria-label={`Hoje, ${clock.weekday}, ${clock.fullDate} às ${clock.time}`}
      className="flex shrink-0 items-center gap-2 rounded-xl border border-[#dce5dd] bg-white px-3 py-1.5 shadow-[0_0.2rem_0.6rem_rgb(23_33_27/4%)] sm:px-3.5 sm:py-2"
    >
      <CalendarDays
        aria-hidden="true"
        className="shrink-0 text-[#4a7957]"
        size={18}
      />
      <div className="grid leading-tight">
        <span className="whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.06em] text-[#4a7957]">
          Hoje · <span className="sm:hidden">{clock.shortWeekday}</span>
          <span className="hidden sm:inline">{clock.weekday}</span>
        </span>
        <span className="whitespace-nowrap text-xs font-bold tabular-nums text-[#17211b]">
          <span className="sm:hidden">{clock.shortDate}</span>
          <span className="hidden sm:inline">{clock.fullDate}</span>
          {" · "}
          {clock.time}
        </span>
      </div>
    </div>
  );
}

export function DailyOperation() {
  const { role } = useAuth();
  const scope = useQueryScope();
  const [operationMode, setOperationMode] = useState<"services" | "products">(
    "services",
  );
  const [selectedService, setSelectedService] = useState<ServiceType | null>(
    null,
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(
    null,
  );
  const [includeTip, setIncludeTip] = useState(false);
  const [tipCents, setTipCents] = useState(0);
  const [tipTouched, setTipTouched] = useState(false);
  const [differentTipPaymentMethod, setDifferentTipPaymentMethod] =
    useState(false);
  const [tipPaymentMethod, setTipPaymentMethod] =
    useState<PaymentMethod | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittingPackCut, setSubmittingPackCut] = useState(false);
  const [submittingLoyaltyCut, setSubmittingLoyaltyCut] = useState(false);
  const [loadErrorDismissed, setLoadErrorDismissed] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [newClientInitialName, setNewClientInitialName] = useState("");
  const [registrationModalOpen, setRegistrationModalOpen] = useState(false);
  const [purchaseTargetClient, setPurchaseTargetClient] =
    useState<Client | null>(null);
  const [historyTargetClient, setHistoryTargetClient] =
    useState<Client | null>(null);
  const tipInputRef = useRef<HTMLInputElement | null>(null);

  const servicesQuery = useQuery({
    queryKey: queryKeys.serviceTypes(scope),
    queryFn: listServiceTypes,
    staleTime: 10 * 60_000,
  });

  const today = getToday();
  const todayReportQuery = useQuery({
    queryKey: queryKeys.dailyReport(scope, today),
    queryFn: () => getDailyReport(today),
    staleTime: 60_000,
  });

  const todayCounts = useMemo<Record<string, number> | undefined>(() => {
    const report = todayReportQuery.data;
    if (!report) return undefined;
    const map: Record<string, number> = {};
    for (const item of report.services) {
      map[item.serviceTypeId] = item.quantity;
    }
    return map;
  }, [todayReportQuery.data]);

  const totalServicesToday = todayReportQuery.data?.serviceCount;

  const services = servicesQuery.data ?? [];
  const loading = servicesQuery.isPending;
  const loadError =
    !loadErrorDismissed && servicesQuery.error
      ? getApiErrorMessage(
          servicesQuery.error,
          "Não foi possível carregar os serviços.",
        )
      : null;

  function resetTipState() {
    setIncludeTip(false);
    setTipCents(0);
    setTipTouched(false);
    setDifferentTipPaymentMethod(false);
    setTipPaymentMethod(null);
  }

  function resetFormState() {
    setSelectedService(null);
    setPaymentMethod(null);
    resetTipState();
  }

  function chooseService(service: ServiceType) {
    setSelectedService(service);
    setPaymentMethod(null);
    resetTipState();
  }

  function handleToggleIncludeTip(checked: boolean) {
    if (!checked) {
      resetTipState();
      return;
    }
    setIncludeTip(true);
    window.requestAnimationFrame(() => {
      tipInputRef.current?.focus();
    });
  }

  function handleToggleDifferentTipPayment(checked: boolean) {
    setDifferentTipPaymentMethod(checked);
    if (!checked) {
      setTipPaymentMethod(null);
    }
  }

  const tipExceedsMax = includeTip && tipCents > MAX_TIP_CENTS;
  const tipBelowMin = includeTip && tipCents < MIN_TIP_CENTS;
  const missingTipPaymentMethod =
    includeTip && differentTipPaymentMethod && !tipPaymentMethod;
  const isTipValid =
    !includeTip ||
    (tipCents >= MIN_TIP_CENTS &&
      tipCents <= MAX_TIP_CENTS &&
      !missingTipPaymentMethod);

  async function handleSubmit() {
    if (!selectedService || !paymentMethod || submitting) return;
    if (includeTip) {
      setTipTouched(true);
      if (tipCents < MIN_TIP_CENTS) {
        toast.error("Informe um valor de gorjeta de pelo menos R$ 0,01.", {
          duration: 6000,
        });
        return;
      }
      if (tipCents > MAX_TIP_CENTS) {
        toast.error("O valor máximo permitido para gorjeta é R$ 500,00.", {
          duration: 6000,
        });
        return;
      }
      if (differentTipPaymentMethod && !tipPaymentMethod) {
        toast.error("Selecione a forma de pagamento da gorjeta.", {
          duration: 6000,
        });
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload: CreateServiceRecordInput = {
        serviceTypeId: selectedService.id,
        paymentMethod,
        ...(selectedClient ? { clientId: selectedClient.id } : {}),
        ...(includeTip
          ? {
              tipCents: Math.trunc(tipCents),
              ...(differentTipPaymentMethod &&
              tipPaymentMethod &&
              tipPaymentMethod !== paymentMethod
                ? { tipPaymentMethod }
                : {}),
            }
          : {}),
      };
      const createdRecord = await createServiceRecord(payload);
      const serviceTitle = createdRecord.serviceName || selectedService.name;
      const recordedTipCents = createdRecord.tipCents ?? 0;
      const recordedTotalCents =
        createdRecord.totalCents ?? createdRecord.priceCents + recordedTipCents;
      const clientSuffix = selectedClient ? ` (${selectedClient.name})` : "";
      const loyaltySummary = createdRecord.loyaltySummary;
      const loyaltySuffix = loyaltySummary
        ? loyaltySummary.freeCutAvailable
          ? " · Fidelidade: 10/10 (Corte Grátis disponível!)"
          : createdRecord.countsForLoyalty
            ? ` · Fidelidade: ${loyaltySummary.currentCuts}/${loyaltySummary.targetCuts}`
            : ""
        : "";

      if (role === "daily_operator") {
        toast.success(
          recordedTipCents > 0
            ? `${serviceTitle}${clientSuffix} registrado com sucesso · Minha parte: ${formatCurrency(createdRecord.operatorShareCents)} (Serviço: ${formatCurrency(createdRecord.priceCents)} + Gorjeta: ${formatCurrency(recordedTipCents)}).${loyaltySuffix}`
            : `${serviceTitle}${clientSuffix} registrado com sucesso · Minha parte (50%): ${formatCurrency(createdRecord.operatorShareCents)} (Bruto: ${formatCurrency(createdRecord.priceCents)}).${loyaltySuffix}`,
        );
      } else {
        toast.success(
          recordedTipCents > 0
            ? `${serviceTitle}${clientSuffix} registrado com sucesso · Total: ${formatCurrency(recordedTotalCents)} (inclui ${formatCurrency(recordedTipCents)} de gorjeta).${loyaltySuffix}`
            : `${serviceTitle}${clientSuffix} registrado com sucesso.${loyaltySuffix}`,
        );
      }

      resetFormState();
      setSelectedClient(null);
    } catch (cause: unknown) {
      console.error("Não foi possível registrar o atendimento:", cause);
      toast.error(
        getApiErrorMessage(cause, "Não foi possível registrar o atendimento."),
        { duration: 6000 },
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRedeemPackCut(options: {
    tipCents?: number;
    tipPaymentMethod?: PaymentMethod;
    notes?: string;
  }) {
    if (!selectedClient || submittingPackCut || submittingLoyaltyCut || submitting) {
      return;
    }

    setSubmittingPackCut(true);
    try {
      const createdRecord = await createServiceRecord({
        clientId: selectedClient.id,
        useActivePack: true,
        ...(options.tipCents && options.tipCents > 0
          ? {
              tipCents: options.tipCents,
              tipPaymentMethod: options.tipPaymentMethod,
            }
          : {}),
        ...(options.notes ? { notes: options.notes } : {}),
      });

      const summary = createdRecord.packSummary;
      const operatorSuffix =
        role === "daily_operator"
          ? ` · Minha parte: ${formatCurrency(createdRecord.operatorShareCents)} (Ref.: ${formatCurrency(createdRecord.priceCents)})`
          : " · Valor já recebido na compra do pacote";

      if (summary?.needsRenewal || summary?.remainingCuts === 0) {
        toast.success(
          `Último corte do pacote utilizado para ${selectedClient.name}! Cliente precisa renovar.${operatorSuffix}`,
        );
      } else if (summary) {
        toast.success(
          `Corte registrado! Restam ${summary.remainingCuts} de ${summary.totalCuts} cortes no pacote de ${selectedClient.name}.${operatorSuffix}`,
        );
      } else {
        toast.success(
          `Corte do pacote registrado para ${selectedClient.name}!${operatorSuffix}`,
        );
      }

      try {
        const refreshed = await getClient(selectedClient.id);
        setSelectedClient(refreshed);
      } catch {
        if (summary && selectedClient.activePack) {
          setSelectedClient({
            ...selectedClient,
            activePack: {
              ...selectedClient.activePack,
              ...summary,
            },
          });
        }
      }
    } catch (cause: unknown) {
      console.error("Não foi possível registrar o corte do pacote:", cause);
      toast.error(
        getApiErrorMessage(
          cause,
          "Não foi possível registrar o corte do pacote.",
        ),
        { duration: 6000 },
      );
    } finally {
      setSubmittingPackCut(false);
    }
  }

  async function handleRedeemLoyaltyCut(options: {
    tipCents?: number;
    tipPaymentMethod?: PaymentMethod;
    notes?: string;
  }) {
    if (
      !selectedClient ||
      submittingLoyaltyCut ||
      submittingPackCut ||
      submitting
    ) {
      return;
    }

    setSubmittingLoyaltyCut(true);
    try {
      const createdRecord = await createServiceRecord({
        clientId: selectedClient.id,
        useLoyaltyReward: true,
        ...(options.tipCents && options.tipCents > 0
          ? {
              tipCents: options.tipCents,
              tipPaymentMethod: options.tipPaymentMethod,
            }
          : {}),
        ...(options.notes ? { notes: options.notes } : {}),
      });

      const tipValue = createdRecord.tipCents ?? 0;
      const operatorSuffix =
        role === "daily_operator"
          ? ` · Minha parte: ${formatCurrency(createdRecord.operatorShareCents)}${
              tipValue > 0
                ? ` (inclui ${formatCurrency(tipValue)} de gorjeta)`
                : ""
            }`
          : tipValue > 0
            ? ` · Gorjeta: ${formatCurrency(tipValue)}`
            : " · Cortesia (R$ 0,00)";

      toast.success(
        `Corte gratuito de fidelidade resgatado para ${selectedClient.name}! Contador reiniciado para 0/10.${operatorSuffix}`,
      );

      try {
        const refreshed = await getClient(selectedClient.id);
        setSelectedClient(refreshed);
      } catch {
        if (createdRecord.loyaltySummary) {
          setSelectedClient({
            ...selectedClient,
            loyalty: createdRecord.loyaltySummary,
          });
        }
      }
    } catch (cause: unknown) {
      console.error("Não foi possível resgatar o corte de fidelidade:", cause);
      toast.error(
        getApiErrorMessage(
          cause,
          "Não foi possível resgatar o corte gratuito de fidelidade.",
        ),
        { duration: 6000 },
      );
    } finally {
      setSubmittingLoyaltyCut(false);
    }
  }

  function handleClientCreated(client: Client) {
    setRegistrationModalOpen(false);
    setSelectedClient(client);
    toast.success(`Cliente ${client.name} cadastrado e selecionado.`);
  }

  function handlePackPurchased(
    updatedClient: Client,
    createdPack: ClientPackDetail,
  ) {
    setPurchaseTargetClient(null);
    setSelectedClient(updatedClient);
    if ((createdPack.usedCuts ?? 0) > 0) {
      toast.success(
        `Pacote "${createdPack.planName}" ativado e 1º corte registrado para ${updatedClient.name}! Restam ${createdPack.remainingCuts} cortes disponíveis.`,
      );
    } else {
      toast.success(
        `Pacote "${createdPack.planName}" ativado para ${updatedClient.name} (${createdPack.remainingCuts} cortes disponíveis).`,
      );
    }
  }

  const effectiveDifferentTipMethod =
    includeTip &&
    differentTipPaymentMethod &&
    tipPaymentMethod &&
    tipPaymentMethod !== paymentMethod
      ? tipPaymentMethod
      : null;

  return (
    <section className="grid gap-4 sm:gap-6">
      <div className="flex min-w-0 items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="mb-0.5 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
            DailyCheckout
          </p>
          <h1 className="m-0 whitespace-nowrap text-[clamp(1.65rem,6.5vw,2.4rem)] font-bold leading-tight tracking-[-0.04em]">
            Operação
          </h1>
        </div>
        <LiveDateTimeBadge />
      </div>

      <div className="mx-auto w-full max-w-[42rem]">
        <LayoutGroup id="operation-mode-tabs">
          <div
            aria-label="Tipo de lançamento"
            className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#dce5dd] bg-white p-1.5 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)]"
            role="tablist"
          >
            <button
              aria-selected={operationMode === "services"}
              className={`group relative flex min-h-11 items-center justify-center rounded-xl px-3 py-2 text-sm font-bold transition-colors duration-200 select-none ${
                operationMode === "services"
                  ? "text-[#2f6840]"
                  : "text-[#617067] hover:bg-[#f5f7f4]/80 hover:text-[#2f6840]"
              }`}
              onClick={() => setOperationMode("services")}
              role="tab"
              type="button"
            >
              {operationMode === "services" && (
                <NavActivePill layoutId="operation-tab" />
              )}
              <span className="relative z-10 flex items-center justify-center gap-2 transition-transform duration-150 group-active:scale-[0.97]">
                <NavAnimatedIcon isActive={operationMode === "services"}>
                  <Scissors
                    aria-hidden="true"
                    size={17}
                    strokeWidth={operationMode === "services" ? 2.2 : 1.9}
                  />
                </NavAnimatedIcon>
                <span>Serviços</span>
              </span>
            </button>
            <button
              aria-selected={operationMode === "products"}
              className={`group relative flex min-h-11 items-center justify-center rounded-xl px-3 py-2 text-sm font-bold transition-colors duration-200 select-none ${
                operationMode === "products"
                  ? "text-[#2f6840]"
                  : "text-[#617067] hover:bg-[#f5f7f4]/80 hover:text-[#2f6840]"
              }`}
              onClick={() => setOperationMode("products")}
              role="tab"
              type="button"
            >
              {operationMode === "products" && (
                <NavActivePill layoutId="operation-tab" />
              )}
              <span className="relative z-10 flex items-center justify-center gap-2 transition-transform duration-150 group-active:scale-[0.97]">
                <NavAnimatedIcon isActive={operationMode === "products"}>
                  <ShoppingBag
                    aria-hidden="true"
                    size={17}
                    strokeWidth={operationMode === "products" ? 2.2 : 1.9}
                  />
                </NavAnimatedIcon>
                <span>Produtos</span>
              </span>
            </button>
          </div>
        </LayoutGroup>
      </div>

      {operationMode === "products" && (
        <div className="mx-auto w-full max-w-[42rem]">
          <ProductQuickSaleSection />
        </div>
      )}

      {operationMode === "services" && loading && (
        <div className="mx-auto w-full max-w-[42rem]">
          <LoadingMessage variant="cards">
            Carregando serviços disponíveis...
          </LoadingMessage>
        </div>
      )}
      {operationMode === "services" && !loading && loadError && (
        <EmptyState
          icon={<AlertCircle size={28} />}
          onClose={() => setLoadErrorDismissed(true)}
          title="Não foi possível carregar os serviços"
        >
          {loadError}
        </EmptyState>
      )}
      {operationMode === "services" && !loading && !loadError && services.length === 0 && (
        <EmptyState
          icon={<Scissors size={28} />}
          title="Nenhum serviço disponível"
        >
          Cadastre um serviço ativo para começar a registrar atendimentos.
        </EmptyState>
      )}
      {operationMode === "services" && !loading && !loadError && services.length > 0 && (
        <div className="mx-auto grid w-full min-w-0 max-w-[42rem] grid-cols-1 gap-3.5 sm:gap-5">
          <ClientQuickPicker
            hasSelectedStandaloneService={Boolean(selectedService)}
            onOpenHistory={(client) => setHistoryTargetClient(client)}
            onOpenNewClient={(initialName = "") => {
              setNewClientInitialName(initialName);
              setRegistrationModalOpen(true);
            }}
            onOpenPurchasePack={(client) => setPurchaseTargetClient(client)}
            onRedeemLoyaltyCut={handleRedeemLoyaltyCut}
            onRedeemPackCut={handleRedeemPackCut}
            onSelectClient={(client) => {
              setSelectedClient(client);
            }}
            selectedClient={selectedClient}
            submittingLoyaltyCut={submittingLoyaltyCut}
            submittingPackCut={submittingPackCut}
          />

          <div className="motion-content grid gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="m-0 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
                {selectedClient
                  ? `Ou selecione um serviço avulso para ${selectedClient.name}`
                  : "Registrar serviço avulso"}
              </p>
              {typeof totalServicesToday === "number" && (
                <span className="shrink-0 rounded-full border border-[#c8decb] bg-[#e8f2ea] px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#2f6840]">
                  {totalServicesToday} hoje
                </span>
              )}
            </div>
            <ServiceSelector
              onSelect={chooseService}
              services={services}
              todayCounts={todayCounts}
            />
          </div>
        </div>
      )}

      <AnimatePresence>
        {selectedService && (
          <ModalOverlay
            ariaLabelledBy="service-confirm-drawer-title"
            disabled={submitting}
            key={`service-confirm-${selectedService.id}`}
            maxWidthClass="max-w-[34rem]"
            onClose={resetFormState}
          >
            <div
              aria-hidden="true"
              className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#c8d6ca] sm:hidden"
            />

            <div className="grid shrink-0 gap-3 border-b border-[#e8eee9] px-5 pt-3 pb-3.5 sm:pt-4">
              <div className="flex items-center justify-between gap-3">
                <h2
                  className="m-0 min-w-0 text-xs leading-snug font-bold uppercase tracking-[0.08em] text-[#4a7957]"
                  id="service-confirm-drawer-title"
                >
                  {selectedClient
                    ? `Registrar atendimento para ${selectedClient.name}`
                    : "Registrar atendimento"}
                </h2>
                <IconButton
                  aria-label="Fechar registro de atendimento"
                  disabled={submitting}
                  icon={<X size={18} />}
                  onClick={resetFormState}
                  title="Fechar"
                  type="button"
                />
              </div>
              <ServiceBadge service={selectedService} />
            </div>

            <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto px-5 py-4">
              {selectedClient &&
                getClientLoyalty(selectedClient).freeCutAvailable &&
                isLoyaltyEligibleServiceName(selectedService.name) && (
                  <p className="m-0 rounded-xl border border-[#ead9a6] bg-[#fff9e8] px-3.5 py-2.5 text-xs font-medium text-[#805d12]">
                    Cliente já atingiu 10/10 — este corte avulso não acumula
                    para o próximo prêmio. Para usar o prêmio, feche e clique em
                    Resgatar Corte Grátis.
                  </p>
                )}

              <PaymentMethodSelector
                onChange={setPaymentMethod}
                value={paymentMethod}
              />

              <div className="grid gap-3 border-t border-[#e8eee9] pt-4">
                <label
                  className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[0.65rem] border p-2.5 text-sm font-bold text-[#34443a] transition-[background-color,border-color] duration-180 ${
                    includeTip
                      ? "border-[#4a7957] bg-[#e8f2ea]"
                      : "border-[#dce5dd] bg-white"
                  }`}
                >
                  <input
                    checked={includeTip}
                    className="h-4 w-4 accent-[#2f6840]"
                    onChange={(event) =>
                      handleToggleIncludeTip(event.target.checked)
                    }
                    type="checkbox"
                  />
                  <span>Incluir gorjeta</span>
                </label>

                {includeTip && (
                  <div className="motion-content grid gap-3.5 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] p-3.5">
                    <label className="grid gap-1.5 text-sm font-bold text-[#34443a]">
                      Valor da gorjeta
                      <CurrencyInput
                        aria-invalid={
                          tipExceedsMax || (tipTouched && tipBelowMin)
                        }
                        className={`min-h-12 w-full rounded-[0.6rem] border bg-white px-3.5 py-2.5 text-lg font-bold tracking-tight text-[#23372a] focus-visible:outline-2 ${
                          tipExceedsMax || (tipTouched && tipBelowMin)
                            ? "border-[#a83e3e] focus-visible:outline-[#a83e3e]"
                            : "border-[#c8d6ca] focus-visible:outline-[#2f6840]"
                        }`}
                        maxDigits={7}
                        onChangeCents={(nextCents) => {
                          setTipCents(nextCents);
                          setTipTouched(true);
                        }}
                        ref={tipInputRef}
                        valueCents={tipCents}
                      />
                      {tipExceedsMax ? (
                        <span
                          className="text-xs font-medium text-[#a83e3e]"
                          role="alert"
                        >
                          O valor máximo permitido para gorjeta é R$ 500,00.
                        </span>
                      ) : tipTouched && tipBelowMin ? (
                        <span
                          className="text-xs font-medium text-[#a83e3e]"
                          role="alert"
                        >
                          Informe um valor de gorjeta de pelo menos R$ 0,01.
                        </span>
                      ) : (
                        <span className="text-xs font-normal text-[#617067]">
                          Digite apenas números (mín. R$ 0,01 · máx. R$ 500,00).
                        </span>
                      )}
                    </label>

                    <label
                      className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[0.65rem] border p-2.5 text-sm font-medium text-[#34443a] transition-[background-color,border-color] duration-180 ${
                        differentTipPaymentMethod
                          ? "border-[#4a7957] bg-[#e8f2ea]"
                          : "border-[#dce5dd] bg-white"
                      }`}
                    >
                      <input
                        checked={differentTipPaymentMethod}
                        className="h-4 w-4 accent-[#2f6840]"
                        onChange={(event) =>
                          handleToggleDifferentTipPayment(event.target.checked)
                        }
                        type="checkbox"
                      />
                      <span>Gorjeta em outra forma de pagamento</span>
                    </label>

                    {differentTipPaymentMethod ? (
                      <div className="motion-content rounded-lg bg-white p-3">
                        <PaymentMethodSelector
                          legend="Forma de pagamento da gorjeta"
                          name="tip-payment-method"
                          onChange={(method) => {
                            setTipPaymentMethod(method);
                          }}
                          value={tipPaymentMethod}
                        />
                      </div>
                    ) : (
                      paymentMethod && (
                        <p className="m-0 text-xs text-[#617067]">
                          Gorjeta na mesma forma de pagamento do serviço (
                          <strong className="text-[#34443a]">
                            {paymentMethodLabel(paymentMethod)}
                          </strong>
                          ).
                        </p>
                      )
                    )}
                  </div>
                )}
              </div>

              {includeTip &&
                tipCents >= MIN_TIP_CENTS &&
                tipCents <= MAX_TIP_CENTS && (
                  <div
                    aria-label="Resumo de confirmação"
                    className="motion-content grid gap-2 rounded-xl border border-[#c8d6ca] bg-[#f5f7f4] p-3.5 text-sm text-[#34443a]"
                  >
                    <p className="m-0 text-xs font-bold uppercase tracking-[0.06em] text-[#4a7957]">
                      Resumo de confirmação
                    </p>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#617067]">
                        Serviço ({selectedService.name}
                        {paymentMethod
                          ? ` · ${paymentMethodLabel(paymentMethod)}`
                          : ""}
                        )
                      </span>
                      <strong className="shrink-0 text-[#23372a]">
                        {formatCurrency(selectedService.priceCents)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[#617067]">
                        Gorjeta
                        {effectiveDifferentTipMethod
                          ? ` (${paymentMethodLabel(effectiveDifferentTipMethod)})`
                          : ""}
                      </span>
                      <strong className="shrink-0 text-[#2f6840]">
                        + {formatCurrency(tipCents)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-[#dce5dd] pt-2 text-base">
                      <strong className="text-[#23372a]">Total</strong>
                      <strong className="shrink-0 text-[#2f6840]">
                        {formatCurrency(selectedService.priceCents + tipCents)}
                      </strong>
                    </div>
                  </div>
                )}
            </div>

            <div className="grid shrink-0 gap-2.5 border-t border-[#e8eee9] bg-white px-5 py-3.5">
              <InlineMutationProgress
                active={submitting}
                label="Registrando atendimento..."
              />

              <Button
                className="w-full"
                disabled={!paymentMethod || !isTipValid || submitting}
                onClick={() => void handleSubmit()}
                type="button"
              >
                {submitting ? "Registrando..." : "Confirmar atendimento"}
              </Button>
            </div>
          </ModalOverlay>
        )}

        {registrationModalOpen && (
          <ClientRegistrationModal
            initialName={newClientInitialName}
            key="client-registration-modal"
            onClose={() => setRegistrationModalOpen(false)}
            onSaved={handleClientCreated}
          />
        )}

        {historyTargetClient && (
          <ClientDetailsModal
            client={historyTargetClient}
            key={`client-details-${historyTargetClient.id}`}
            onClientUpdated={(updated) => {
              setSelectedClient((current) =>
                current && current.id === updated.id ? updated : current,
              );
              setHistoryTargetClient((current) =>
                current && current.id === updated.id ? updated : current,
              );
            }}
            onClose={() => setHistoryTargetClient(null)}
            onRequestRenew={(client) => setPurchaseTargetClient(client)}
          />
        )}

        {purchaseTargetClient && (
          <PackPurchaseModal
            client={purchaseTargetClient}
            key={`pack-purchase-${purchaseTargetClient.id}`}
            onClose={() => setPurchaseTargetClient(null)}
            onPurchased={handlePackPurchased}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
