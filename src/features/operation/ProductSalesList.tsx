import { RotateCcw, User } from "lucide-react";
import type { ProductSale } from "../../api/types";
import type { UserRole } from "../../auth/roles";
import { Button } from "../../components/ui/Button";
import {
  formatCurrency,
  formatDateTimeSaoPaulo,
  paymentMethodLabel,
  productCategoryLabel,
} from "../../lib/formatters";
import { ProductThumbnail } from "../products/ProductThumbnail";
import { MoneyValue } from "../../ui/privacy";

export function ProductSalesList({
  sales,
  role,
  cancelingSaleId,
  onCancelSale,
  emptyMessage = "Nenhuma venda de produto registrada nesta data.",
}: {
  sales: ProductSale[];
  role: UserRole | null;
  cancelingSaleId: string | null;
  onCancelSale: (sale: ProductSale) => Promise<void> | void;
  emptyMessage?: string;
}) {
  if (sales.length === 0) {
    return <p className="m-0 text-sm text-[#617067]">{emptyMessage}</p>;
  }

  return (
    <ul className="m-0 grid min-w-0 list-none gap-2.5 p-0">
      {sales.map((sale) => {
        const isCanceling = cancelingSaleId === sale.id;

        return (
          <li
            className="grid min-w-0 gap-2 rounded-xl border border-[#dce5dd] bg-[#f5f7f4] p-3.5 text-[#34443a]"
            key={sale.id}
          >
            <div className="flex min-w-0 items-start justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <ProductThumbnail
                  alt={sale.productName}
                  category={sale.productCategory}
                  className="bg-white"
                  imageUrl={sale.productImageUrl}
                  size="sm"
                />
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                  <strong className="text-sm leading-snug text-[#17211b] sm:text-base">
                    {sale.productName}
                  </strong>
                  <span className="rounded-md bg-[#e8f2ea] px-2 py-0.5 text-xs font-extrabold text-[#2f6840]">
                    {sale.quantity}x
                  </span>
                  <span className="rounded-md border border-[#dce5dd] bg-white px-2 py-0.5 text-[11px] font-bold text-[#617067]">
                    {productCategoryLabel(sale.productCategory)}
                  </span>
                  {sale.clientName && (
                    <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-[#c8d6ca] bg-white px-2 py-0.5 text-xs font-bold text-[#23372a]">
                      <User
                        aria-hidden="true"
                        className="shrink-0 text-[#4a7957]"
                        size={12}
                      />
                      <span className="truncate">{sale.clientName}</span>
                    </span>
                  )}
                </div>
              </div>
              <Button
                aria-label={`Cancelar venda de ${sale.productName}`}
                className="!min-h-8 h-8 flex shrink-0 items-center gap-1 px-2.5 py-1 text-xs whitespace-nowrap"
                disabled={Boolean(cancelingSaleId)}
                onClick={() => void onCancelSale(sale)}
                title="Cancelar venda"
                type="button"
                variant="danger"
              >
                <RotateCcw aria-hidden="true" size={13} />
                <span>{isCanceling ? "Cancelando..." : "Cancelar"}</span>
              </Button>
            </div>

            <div className="grid gap-0.5">
              <small className="text-xs text-[#617067]">
                {paymentMethodLabel(sale.paymentMethod)}
                {sale.quantity > 1 && (
                  <>
                    {" "}
                    · {sale.quantity} ×{" "}
                    <MoneyValue>{formatCurrency(sale.unitPriceCents)}</MoneyValue>
                  </>
                )}
                {sale.createdBy ? ` · Lançado por: ${sale.createdBy.name}` : ""}
                {sale.occurredAt
                  ? ` · ${formatDateTimeSaoPaulo(sale.occurredAt)}`
                  : ""}
              </small>
              {sale.notes && (
                <small className="break-words text-xs text-[#617067]">
                  Obs.: {sale.notes}
                </small>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e2ebe4] pt-2 text-xs">
              <span className="text-[#617067]">
                {role === "daily_operator"
                  ? "Venda da barbearia (sem comissão)"
                  : `${sale.quantity} ${sale.quantity === 1 ? "unidade" : "unidades"}`}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#e8f2ea] px-2 py-0.5 font-bold text-[#2f6840]">
                Total:{" "}
                <strong className="text-sm">
                  <MoneyValue>{formatCurrency(sale.totalCents)}</MoneyValue>
                </strong>
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
