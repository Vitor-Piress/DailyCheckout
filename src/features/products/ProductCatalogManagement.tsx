import { Edit3, Plus, Power, Search, ShoppingBag, X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { useEffect, useState } from "react";
import { ApiError } from "../../api/client";
import { subscribeProductInvalidation } from "../../api/clientInvalidation";
import { listProducts, updateProduct } from "../../api/dailyCheckoutApi";
import type { Product, ProductCategory } from "../../api/types";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { FeedbackMessage } from "../../components/ui/FeedbackMessage";
import { LoadingMessage } from "../../components/ui/LoadingMessage";
import { InlineMutationProgress } from "../../components/ui/ProgressBar";
import { getApiErrorMessage } from "../../lib/errors";
import {
  formatCurrency,
  productCategoryLabel,
  productCategoryOptions,
} from "../../lib/formatters";
import {
  useManagementLoadingSync,
  useManagementRefreshToken,
} from "../management/managementContext";
import { ProductFormModal } from "./ProductFormModal";
import { ProductThumbnail } from "./ProductThumbnail";

type StatusFilter = "all" | "active" | "inactive";

export function ProductCatalogManagement({
  refreshToken: propRefreshToken,
}: {
  refreshToken?: number;
}) {
  const outletRefreshToken = useManagementRefreshToken();
  const refreshToken = propRefreshToken ?? outletRefreshToken;
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | "all">(
    "all",
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [invalidationNonce, setInvalidationNonce] = useState(0);
  const [settledRequestKey, setSettledRequestKey] = useState<string | null>(
    null,
  );
  const [errorState, setErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [modalTarget, setModalTarget] = useState<
    { open: false } | { open: true; product: Product | null }
  >({ open: false });
  const [togglingProductId, setTogglingProductId] = useState<string | null>(
    null,
  );

  const requestKey = `${refreshToken}|${invalidationNonce}`;
  const loading = settledRequestKey !== requestKey;
  const loadError = errorState?.key === requestKey ? errorState.message : null;

  useManagementLoadingSync(loading);

  useEffect(() => {
    return subscribeProductInvalidation(() => {
      setInvalidationNonce((n) => n + 1);
    });
  }, []);

  useEffect(() => {
    let active = true;
    void listProducts({ includeInactive: true })
      .then((items) => {
        if (active) {
          setProducts(items);
        }
      })
      .catch((cause: unknown) => {
        if (!active) return;
        console.error("Não foi possível carregar o catálogo de produtos:", cause);
        setErrorState({
          key: requestKey,
          message:
            cause instanceof ApiError && cause.status === 403
              ? "Seu perfil não possui acesso à gestão de produtos."
              : getApiErrorMessage(
                  cause,
                  "Não foi possível carregar os produtos.",
                ),
        });
      })
      .finally(() => {
        if (active) {
          setSettledRequestKey(requestKey);
        }
      });

    return () => {
      active = false;
    };
  }, [requestKey]);

  const activeCount = products.filter((item) => item.active).length;
  const inactiveCount = products.length - activeCount;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter((product) => {
    if (statusFilter === "active" && !product.active) return false;
    if (statusFilter === "inactive" && product.active) return false;
    if (categoryFilter !== "all" && product.category !== categoryFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = `${product.name} ${product.description ?? ""}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  function handleSaved(saved: Product, mode: "created" | "updated") {
    setModalTarget({ open: false });
    setActionError(null);
    setSuccess(
      mode === "created"
        ? `Produto "${saved.name}" cadastrado com sucesso.`
        : `Produto "${saved.name}" atualizado com sucesso.`,
    );
  }

  async function handleToggleActive(product: Product) {
    if (togglingProductId) return;

    const nextActive = !product.active;
    if (!nextActive) {
      const confirmed = window.confirm(
        `Deseja desativar o produto "${product.name}"?\n\nEle deixará de aparecer na tela de vendas, mas o histórico e os relatórios serão mantidos.`,
      );
      if (!confirmed) return;
    }

    setTogglingProductId(product.id);
    setActionError(null);
    setSuccess(null);
    try {
      const updated = await updateProduct(product.id, { active: nextActive });
      setProducts((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      setSuccess(
        nextActive
          ? `Produto "${updated.name}" reativado no catálogo.`
          : `Produto "${updated.name}" desativado do catálogo.`,
      );
    } catch (cause: unknown) {
      setActionError(
        getApiErrorMessage(
          cause,
          "Não foi possível atualizar o status do produto.",
        ),
      );
    } finally {
      setTogglingProductId(null);
    }
  }

  return (
    <div className="grid min-w-0 gap-4 rounded-2xl border border-[#dce5dd] bg-white p-4 shadow-[0_0.5rem_1.5rem_rgb(23_33_27/5%)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
            Catálogo
          </p>
          <h2 className="m-0 text-base text-[#17211b] sm:text-lg">Produtos</h2>
        </div>
        <Button
          className="!min-h-11 h-11 flex w-full shrink-0 items-center justify-center gap-1.5 px-3.5 text-sm whitespace-nowrap min-[380px]:w-auto"
          onClick={() => setModalTarget({ open: true, product: null })}
          type="button"
        >
          <Plus aria-hidden="true" size={18} />
          <span>Novo Produto</span>
        </Button>
      </div>

      {success && (
        <FeedbackMessage
          message={success}
          onClose={() => setSuccess(null)}
        />
      )}

      {(loadError || actionError) && (
        <FeedbackMessage
          message={(actionError ?? loadError) || ""}
          onClose={() => {
            setActionError(null);
            setErrorState(null);
          }}
          variant="error"
        />
      )}

      <div className="grid gap-3">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#4a7957]"
            size={17}
          />
          <input
            aria-label="Buscar produto no catálogo"
            className="min-h-11 w-full rounded-xl border border-[#c8d6ca] bg-[#f5f7f4] pr-9 pl-10 text-sm text-[#17211b] placeholder:text-[#617067] focus:bg-white focus-visible:outline-2 focus-visible:outline-[#2f6840]"
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar por nome ou descrição..."
            type="search"
            value={searchQuery}
          />
          {searchQuery && (
            <button
              aria-label="Limpar busca"
              className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#617067] hover:bg-[#dce5dd]"
              onClick={() => setSearchQuery("")}
              type="button"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            aria-label="Filtrar por status"
            className="flex flex-wrap gap-1.5"
            role="group"
          >
            {(
              [
                { value: "all", label: `Todos (${products.length})` },
                { value: "active", label: `Ativos (${activeCount})` },
                { value: "inactive", label: `Inativos (${inactiveCount})` },
              ] as const
            ).map((option) => (
              <button
                aria-pressed={statusFilter === option.value}
                className={`min-h-8 rounded-full border px-3 py-1 text-xs font-bold transition ${
                  statusFilter === option.value
                    ? "border-[#2f6840] bg-[#e8f2ea] text-[#2f6840]"
                    : "border-[#dce5dd] bg-white text-[#617067] hover:border-[#4a7957]"
                }`}
                key={option.value}
                onClick={() => setStatusFilter(option.value)}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div
          aria-label="Filtrar por categoria"
          className="flex gap-1.5 overflow-x-auto pb-1"
          role="tablist"
        >
          <button
            aria-selected={categoryFilter === "all"}
            className={`min-h-8 shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition ${
              categoryFilter === "all"
                ? "border-[#2f6840] bg-[#2f6840] text-white"
                : "border-[#dce5dd] bg-white text-[#34443a] hover:border-[#4a7957] hover:bg-[#e8f2ea]"
            }`}
            onClick={() => setCategoryFilter("all")}
            role="tab"
            type="button"
          >
            Todas categorias
          </button>
          {productCategoryOptions.map((option) => (
            <button
              aria-selected={categoryFilter === option.value}
              className={`min-h-8 shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition ${
                categoryFilter === option.value
                  ? "border-[#2f6840] bg-[#2f6840] text-white"
                  : "border-[#dce5dd] bg-white text-[#34443a] hover:border-[#4a7957] hover:bg-[#e8f2ea]"
              }`}
              key={option.value}
              onClick={() => setCategoryFilter(option.value)}
              role="tab"
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <InlineMutationProgress
        active={Boolean(togglingProductId)}
        label="Atualizando status do produto..."
      />

      {loading && (
        <LoadingMessage resetKey={requestKey} variant="list">
          Carregando catálogo de produtos...
        </LoadingMessage>
      )}

      {!loading && !loadError && products.length === 0 && (
        <EmptyState
          icon={<ShoppingBag size={28} />}
          title="Nenhum produto cadastrado"
        >
          Cadastre pomadas, bebidas, camisetas, relógios ou outros produtos para
          habilitar as vendas avulsas.
        </EmptyState>
      )}

      {!loading &&
        !loadError &&
        products.length > 0 &&
        filteredProducts.length === 0 && (
          <p className="m-0 rounded-xl border border-dashed border-[#c8d6ca] bg-[#f5f7f4] p-4 text-sm text-[#617067]">
            Nenhum produto encontrado com os filtros selecionados.
          </p>
        )}

      {!loading && filteredProducts.length > 0 && (
        <ul className="motion-stagger m-0 grid min-w-0 list-none gap-3 p-0">
          {filteredProducts.map((product) => {
            const isToggling = togglingProductId === product.id;

            return (
              <li
                className={`grid min-w-0 gap-3 rounded-xl border p-3.5 transition ${
                  product.active
                    ? "border-[#dce5dd] bg-[#f5f7f4]"
                    : "border-[#e5e8e5] bg-[#f8f9f8] opacity-75"
                }`}
                key={product.id}
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <ProductThumbnail
                      alt={product.name}
                      category={product.category}
                      className="bg-white"
                      imageUrl={product.imageUrl}
                      size="md"
                    />
                    <div className="grid min-w-0 gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="break-words text-sm text-[#17211b] sm:text-base">
                          {product.name}
                        </strong>
                        <span className="rounded-md bg-[#e8f2ea] px-2 py-0.5 text-[11px] font-bold text-[#2f6840]">
                          {productCategoryLabel(product.category)}
                        </span>
                        {!product.active && (
                          <span className="rounded-md border border-[#d6dad7] bg-white px-2 py-0.5 text-[11px] font-bold text-[#617067]">
                            Inativo
                          </span>
                        )}
                      </div>
                      {product.description && (
                        <small className="break-words text-xs text-[#617067]">
                          {product.description}
                        </small>
                      )}
                    </div>
                  </div>
                  <strong className="shrink-0 whitespace-nowrap pt-0.5 text-base font-extrabold text-[#2f6840]">
                    {formatCurrency(product.priceCents)}
                  </strong>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e2ebe4] pt-2.5">
                  <Button
                    className="!min-h-9 flex h-9 items-center gap-1.5 px-3 py-1.5 text-xs"
                    disabled={Boolean(togglingProductId)}
                    onClick={() => setModalTarget({ open: true, product })}
                    type="button"
                    variant="secondary"
                  >
                    <Edit3 aria-hidden="true" size={14} />
                    <span>Editar</span>
                  </Button>
                  <Button
                    className="!min-h-9 flex h-9 items-center gap-1.5 px-3 py-1.5 text-xs"
                    disabled={Boolean(togglingProductId)}
                    onClick={() => void handleToggleActive(product)}
                    type="button"
                    variant={product.active ? "danger" : "primary"}
                  >
                    <Power aria-hidden="true" size={14} />
                    <span>
                      {isToggling
                        ? "Atualizando..."
                        : product.active
                          ? "Desativar"
                          : "Reativar"}
                    </span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AnimatePresence>
        {modalTarget.open && (
          <ProductFormModal
            key={modalTarget.product?.id ?? "new-product"}
            onClose={() => setModalTarget({ open: false })}
            onSaved={handleSaved}
            product={modalTarget.product}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
