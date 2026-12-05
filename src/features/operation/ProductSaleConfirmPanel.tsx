import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createProductSale, listClients } from "../../api/dailyCheckoutApi";
import type {
  Client,
  PaymentMethod,
  Product,
  ProductSale,
} from "../../api/types";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { FeedbackMessage } from "../../components/ui/FeedbackMessage";
import { IconButton } from "../../components/ui/IconButton";
import { LoadingMessage } from "../../components/ui/LoadingMessage";
import { Panel } from "../../components/ui/Panel";
import { InlineMutationProgress } from "../../components/ui/ProgressBar";
import { getApiErrorMessage } from "../../lib/errors";
import {
  formatCurrency,
  formatPhone,
  productCategoryLabel,
} from "../../lib/formatters";
import { ProductThumbnail } from "../products/ProductThumbnail";
import { PaymentMethodSelector } from "./PaymentMethodSelector";

const MIN_QUANTITY = 1;
const MAX_QUANTITY = 100;

export function ProductSaleConfirmPanel({
  product,
  onBack,
  onSuccess,
}: {
  product: Product;
  onBack: () => void;
  onSuccess: (sale: ProductSale) => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(
    null,
  );
  const [extrasExpanded, setExtrasExpanded] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [clientQuery, setClientQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [clientResults, setClientResults] = useState<Client[]>([]);
  const [searchingClients, setSearchingClients] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = clientQuery.trim();
      setDebouncedQuery(next);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [clientQuery]);

  useEffect(() => {
    if (!extrasExpanded || (!clientDropdownOpen && !debouncedQuery)) {
      return;
    }

    let active = true;
    void listClients({
      q: debouncedQuery || undefined,
      limit: 6,
      offset: 0,
    })
      .then((response) => {
        if (active) {
          setClientResults(response.items);
        }
      })
      .catch(() => {
        if (active) {
          setClientResults([]);
        }
      })
      .finally(() => {
        if (active) {
          setSearchingClients(false);
        }
      });

    return () => {
      active = false;
    };
  }, [clientDropdownOpen, debouncedQuery, extrasExpanded]);

  const visualSubtotalCents = product.priceCents * quantity;

  function changeQuantity(delta: number) {
    setQuantity((current) => {
      const next = current + delta;
      if (next < MIN_QUANTITY) return MIN_QUANTITY;
      if (next > MAX_QUANTITY) return MAX_QUANTITY;
      return next;
    });
  }

  async function handleConfirm() {
    if (!paymentMethod || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const created = await createProductSale({
        productId: product.id,
        paymentMethod,
        quantity,
        ...(selectedClient ? { clientId: selectedClient.id } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      onSuccess(created);
    } catch (cause: unknown) {
      console.error("Não foi possível registrar a venda do produto:", cause);
      setError(
        getApiErrorMessage(cause, "Não foi possível registrar a venda."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Panel className="motion-content grid gap-5">
      <div className="grid gap-3.5">
        <div className="flex items-center gap-4">
          <IconButton
            aria-label="Voltar para produtos"
            disabled={submitting}
            icon={<ArrowLeft size={18} />}
            onClick={onBack}
            title="Voltar para produtos"
            type="button"
          />
          <p className="m-0 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
            Registrar venda de produto
          </p>
        </div>

        <Badge>
          <ProductThumbnail
            alt={product.name}
            category={product.category}
            className="bg-white"
            imageUrl={product.imageUrl}
            size="sm"
          />
          <div className="grid min-w-0 leading-tight">
            <span className="truncate text-base sm:text-lg">{product.name}</span>
            <span className="text-xs font-semibold text-[#4a7957]">
              {productCategoryLabel(product.category)} · Unitário:{" "}
              {formatCurrency(product.priceCents)}
            </span>
          </div>
          <strong className="ml-auto shrink-0 text-lg text-[#2f6840]">
            {formatCurrency(visualSubtotalCents)}
          </strong>
        </Badge>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] px-3.5 py-3">
        <div className="grid gap-0.5">
          <span className="text-sm font-bold text-[#34443a]">Quantidade</span>
          <span className="text-xs text-[#617067]">
            {quantity} {quantity === 1 ? "unidade" : "unidades"} ·{" "}
            {formatCurrency(visualSubtotalCents)}
          </span>
        </div>
        <div
          aria-label="Quantidade do produto"
          className="flex items-center gap-2"
          role="group"
        >
          <IconButton
            aria-label="Diminuir quantidade"
            className="bg-white"
            disabled={submitting || quantity <= MIN_QUANTITY}
            icon={<Minus size={18} />}
            onClick={() => changeQuantity(-1)}
            type="button"
          />
          <span className="min-w-10 text-center text-lg font-extrabold tabular-nums text-[#17211b]">
            {quantity}
          </span>
          <IconButton
            aria-label="Aumentar quantidade"
            className="bg-white"
            disabled={submitting || quantity >= MAX_QUANTITY}
            icon={<Plus size={18} />}
            onClick={() => changeQuantity(1)}
            type="button"
          />
        </div>
      </div>

      <PaymentMethodSelector
        onChange={(method) => {
          setPaymentMethod(method);
          if (error) setError(null);
        }}
        value={paymentMethod}
      />

      <div className="grid gap-3 border-t border-[#e8eee9] pt-4">
        <button
          aria-expanded={extrasExpanded}
          className="flex min-h-10 items-center justify-between gap-2 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] px-3.5 py-2 text-left text-xs font-bold text-[#34443a] transition hover:border-[#4a7957] hover:bg-[#e8f2ea]"
          onClick={() => setExtrasExpanded((open) => !open)}
          type="button"
        >
          <span>
            {selectedClient || notes.trim()
              ? `Cliente / observação${selectedClient ? ` (${selectedClient.name})` : ""}`
              : "Vincular cliente ou observação (opcional)"}
          </span>
          {extrasExpanded ? (
            <ChevronUp aria-hidden="true" size={16} />
          ) : (
            <ChevronDown aria-hidden="true" size={16} />
          )}
        </button>

        {extrasExpanded && (
          <div className="motion-content grid gap-3 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] p-3.5">
            {selectedClient ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#9fc2a7] bg-white px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <UserCheck
                    aria-hidden="true"
                    className="shrink-0 text-[#2f6840]"
                    size={17}
                  />
                  <div className="min-w-0">
                    <strong className="block truncate text-sm text-[#17211b]">
                      {selectedClient.name}
                    </strong>
                    {selectedClient.phone && (
                      <small className="block text-xs text-[#617067]">
                        {formatPhone(selectedClient.phone)}
                      </small>
                    )}
                  </div>
                </div>
                <button
                  aria-label="Remover cliente"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#617067] hover:bg-[#e8f2ea] hover:text-[#2f6840]"
                  onClick={() => setSelectedClient(null)}
                  type="button"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <div className="grid gap-2">
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#4a7957]"
                    size={16}
                  />
                  <input
                    aria-label="Buscar cliente opcional"
                    className="min-h-11 w-full rounded-xl border border-[#c8d6ca] bg-white pr-9 pl-9 text-sm text-[#17211b] placeholder:text-[#617067] focus-visible:outline-2 focus-visible:outline-[#2f6840]"
                    onChange={(event) => {
                      setClientQuery(event.target.value);
                      setSearchingClients(true);
                      setClientDropdownOpen(true);
                    }}
                    onFocus={() => {
                      if (!clientDropdownOpen) {
                        setSearchingClients(true);
                        setClientDropdownOpen(true);
                      }
                    }}
                    placeholder="Buscar cliente (opcional)..."
                    type="search"
                    value={clientQuery}
                  />
                  {(clientQuery || clientDropdownOpen) && (
                    <button
                      aria-label="Fechar busca de cliente"
                      className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#617067] hover:bg-[#dce5dd]"
                      onClick={() => {
                        setClientQuery("");
                        setClientDropdownOpen(false);
                      }}
                      type="button"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>

                {clientDropdownOpen && (
                  <div className="grid gap-1.5 rounded-xl border border-[#dce5dd] bg-white p-2">
                    {searchingClients ? (
                      <LoadingMessage variant="compact">
                        Buscando clientes...
                      </LoadingMessage>
                    ) : clientResults.length === 0 ? (
                      <span className="px-2 py-1 text-xs text-[#617067]">
                        Nenhum cliente encontrado.
                      </span>
                    ) : (
                      <ul className="m-0 grid max-h-44 list-none gap-1.5 overflow-y-auto p-0">
                        {clientResults.map((client) => (
                          <li key={client.id}>
                            <button
                              className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#e5ede7] bg-[#f5f7f4] px-2.5 py-2 text-left text-xs transition hover:border-[#2f6840] hover:bg-[#e8f2ea]"
                              onClick={() => {
                                setSelectedClient(client);
                                setClientQuery("");
                                setClientDropdownOpen(false);
                              }}
                              type="button"
                            >
                              <strong className="truncate text-[#17211b]">
                                {client.name}
                              </strong>
                              <span className="shrink-0 text-[#617067]">
                                {formatPhone(client.phone)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}

            <label className="grid gap-1 text-xs font-bold text-[#34443a]">
              Observação (opcional)
              <input
                className="min-h-11 w-full rounded-xl border border-[#c8d6ca] bg-white px-3 py-2 text-sm font-normal text-[#17211b] placeholder:text-[#617067] focus-visible:outline-2 focus-visible:outline-[#2f6840]"
                maxLength={250}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Ex.: entregue no balcão..."
                type="text"
                value={notes}
              />
            </label>
          </div>
        )}
      </div>

      {error && (
        <FeedbackMessage
          message={error}
          onClose={() => setError(null)}
          variant="error"
        />
      )}

      <InlineMutationProgress
        active={submitting}
        label="Registrando venda..."
      />

      <Button
        disabled={!paymentMethod || submitting}
        onClick={() => void handleConfirm()}
        type="button"
      >
        {submitting
          ? "Registrando venda..."
          : `Confirmar venda · ${formatCurrency(visualSubtotalCents)}`}
      </Button>
    </Panel>
  );
}
