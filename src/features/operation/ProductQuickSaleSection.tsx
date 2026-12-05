import { AlertCircle, Search, ShoppingBag, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  subscribeProductInvalidation,
  subscribeReportInvalidation,
} from "../../api/clientInvalidation";
import {
  cancelProductSale,
  listProducts,
  listProductSales,
} from "../../api/dailyCheckoutApi";
import type { Product, ProductCategory, ProductSale } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { EmptyState } from "../../components/ui/EmptyState";
import { ExpandablePanel } from "../../components/ui/ExpandablePanel";
import { FeedbackMessage } from "../../components/ui/FeedbackMessage";
import { LoadingMessage } from "../../components/ui/LoadingMessage";
import { InlineMutationProgress } from "../../components/ui/ProgressBar";
import { useDemo } from "../../demo/demoContext";
import { getApiErrorMessage } from "../../lib/errors";
import {
  formatCurrency,
  getToday,
  productCategoryOptions,
} from "../../lib/formatters";
import { ProductSaleConfirmPanel } from "./ProductSaleConfirmPanel";
import { ProductSalesList } from "./ProductSalesList";
import { ProductSelector } from "./ProductSelector";

export function ProductQuickSaleSection() {
  const { role } = useAuth();
  const { resetVersion } = useDemo();
  const [products, setProducts] = useState<Product[]>([]);
  const [todaySales, setTodaySales] = useState<ProductSale[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [activeCategory, setActiveCategory] = useState<ProductCategory | "all">(
    "all",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [salesExpanded, setSalesExpanded] = useState(false);
  const [cancelingSaleId, setCancelingSaleId] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [invalidationNonce, setInvalidationNonce] = useState(0);
  const [settledRequestKey, setSettledRequestKey] = useState<string | null>(
    null,
  );
  const [errorState, setErrorState] = useState<{
    key: string;
    message: string;
  } | null>(null);

  const today = getToday();
  const requestKey = `${today}|${resetVersion}|${invalidationNonce}|${role ?? ""}`;
  const loading = settledRequestKey !== requestKey;
  const loadError = errorState?.key === requestKey ? errorState.message : null;

  useEffect(() => {
    const unsubProducts = subscribeProductInvalidation(() => {
      setInvalidationNonce((n) => n + 1);
    });
    const unsubReports = subscribeReportInvalidation(() => {
      setInvalidationNonce((n) => n + 1);
    });
    return () => {
      unsubProducts();
      unsubReports();
    };
  }, []);

  useEffect(() => {
    let active = true;

    void Promise.all([listProducts(), listProductSales(today)])
      .then(([catalog, sales]) => {
        if (!active) return;
        setProducts(catalog);
        setTodaySales(sales);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        console.error("Não foi possível carregar os produtos:", cause);
        setErrorState({
          key: requestKey,
          message: getApiErrorMessage(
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
  }, [today, requestKey]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter((product) => {
    if (activeCategory !== "all" && product.category !== activeCategory) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = `${product.name} ${product.description ?? ""}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  function handleSaleCreated(created: ProductSale) {
    setSelectedProduct(null);
    setActionError(null);
    const clientSuffix = created.clientName ? ` (${created.clientName})` : "";
    const qtySuffix = created.quantity > 1 ? ` (${created.quantity}x)` : "";
    setSuccess(
      `${created.productName}${qtySuffix}${clientSuffix} · Venda registrada: ${formatCurrency(created.totalCents)}.`,
    );
    setTodaySales((current) => [created, ...current]);
  }

  async function handleCancelSale(sale: ProductSale) {
    if (cancelingSaleId) return;

    const confirmed = window.confirm(
      `Confirma o cancelamento da venda "${sale.productName}" (${sale.quantity}x · ${formatCurrency(sale.totalCents)})?`,
    );
    if (!confirmed) return;

    setCancelingSaleId(sale.id);
    setActionError(null);
    setSuccess(null);
    try {
      await cancelProductSale(sale.id, "Cancelado na operação diária");
      setTodaySales((current) => current.filter((item) => item.id !== sale.id));
      setSuccess(`Venda de "${sale.productName}" cancelada.`);
    } catch (cause: unknown) {
      setActionError(
        getApiErrorMessage(cause, "Não foi possível cancelar a venda."),
      );
    } finally {
      setCancelingSaleId(null);
    }
  }

  if (loading) {
    return (
      <LoadingMessage variant="cards">
        Carregando produtos disponíveis...
      </LoadingMessage>
    );
  }

  if (loadError) {
    return (
      <EmptyState
        icon={<AlertCircle size={28} />}
        onClose={() => setErrorState(null)}
        title="Não foi possível carregar os produtos"
      >
        {loadError}
      </EmptyState>
    );
  }

  return (
    <div className="motion-content grid gap-5">
      {success && (
        <FeedbackMessage
          message={success}
          onClose={() => setSuccess(null)}
        />
      )}

      {actionError && !selectedProduct && (
        <FeedbackMessage
          message={actionError}
          onClose={() => setActionError(null)}
          variant="error"
        />
      )}

      {selectedProduct ? (
        <ProductSaleConfirmPanel
          key={selectedProduct.id}
          onBack={() => setSelectedProduct(null)}
          onSuccess={handleSaleCreated}
          product={selectedProduct}
        />
      ) : (
        <>
          {products.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag size={28} />}
              title="Nenhum produto ativo"
            >
              Nenhum produto disponível no catálogo para venda avulsa.
            </EmptyState>
          ) : (
            <div className="grid gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="m-0 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
                  Vender produto avulso
                </p>
                <span className="text-xs font-medium text-[#617067]">
                  {filteredProducts.length}{" "}
                  {filteredProducts.length === 1 ? "item" : "itens"}
                </span>
              </div>

              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#4a7957]"
                  size={17}
                />
                <input
                  aria-label="Buscar produto"
                  className="min-h-11 w-full rounded-xl border border-[#dce5dd] bg-white pr-9 pl-10 text-sm text-[#17211b] placeholder:text-[#617067] focus-visible:outline-2 focus-visible:outline-[#2f6840]"
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Buscar produto..."
                  type="search"
                  value={searchQuery}
                />
                {searchQuery && (
                  <button
                    aria-label="Limpar busca de produto"
                    className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#617067] hover:bg-[#f5f7f4]"
                    onClick={() => setSearchQuery("")}
                    type="button"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <div
                aria-label="Filtrar por categoria"
                className="flex gap-1.5 overflow-x-auto pb-1"
                role="tablist"
              >
                <button
                  aria-selected={activeCategory === "all"}
                  className={`min-h-9 shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    activeCategory === "all"
                      ? "border-[#2f6840] bg-[#2f6840] text-white"
                      : "border-[#dce5dd] bg-white text-[#34443a] hover:border-[#4a7957] hover:bg-[#e8f2ea]"
                  }`}
                  onClick={() => setActiveCategory("all")}
                  role="tab"
                  type="button"
                >
                  Todos ({products.length})
                </button>
                {productCategoryOptions.map((option) => {
                  const count = products.filter(
                    (item) => item.category === option.value,
                  ).length;
                  if (count === 0) return null;
                  const isActive = activeCategory === option.value;
                  return (
                    <button
                      aria-selected={isActive}
                      className={`min-h-9 shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        isActive
                          ? "border-[#2f6840] bg-[#2f6840] text-white"
                          : "border-[#dce5dd] bg-white text-[#34443a] hover:border-[#4a7957] hover:bg-[#e8f2ea]"
                      }`}
                      key={option.value}
                      onClick={() => setActiveCategory(option.value)}
                      role="tab"
                      type="button"
                    >
                      {option.label} ({count})
                    </button>
                  );
                })}
              </div>

              {filteredProducts.length === 0 ? (
                <p className="m-0 rounded-xl border border-dashed border-[#c8d6ca] bg-white p-4 text-center text-sm text-[#617067]">
                  Nenhum produto encontrado com esse filtro.
                </p>
              ) : (
                <ProductSelector
                  onSelect={(product) => {
                    setSelectedProduct(product);
                    setSuccess(null);
                    setActionError(null);
                  }}
                  products={filteredProducts}
                />
              )}
            </div>
          )}

          <ExpandablePanel
            badge={
              <span className="inline-flex items-center rounded-full border border-[#dce5dd] bg-[#f5f7f4] px-2 py-0.5 text-xs font-bold text-[#2f6840]">
                {todaySales.length}{" "}
                {todaySales.length === 1 ? "venda" : "vendas"}
              </span>
            }
            expanded={salesExpanded}
            eyebrow={
              role === "daily_operator"
                ? "Minhas vendas hoje"
                : "Movimentação de hoje"
            }
            icon={<ShoppingBag aria-hidden="true" size={20} />}
            id="operation-today-product-sales"
            onToggle={() => setSalesExpanded((open) => !open)}
            title="Vendas de produtos hoje"
          >
            <InlineMutationProgress
              active={Boolean(cancelingSaleId)}
              label="Cancelando venda..."
            />
            <ProductSalesList
              cancelingSaleId={cancelingSaleId}
              emptyMessage="Nenhuma venda de produto registrada hoje."
              onCancelSale={handleCancelSale}
              role={role}
              sales={todaySales}
            />
          </ExpandablePanel>
        </>
      )}
    </div>
  );
}
