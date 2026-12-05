import type { Product } from "../../api/types";
import { formatCurrency, productCategoryLabel } from "../../lib/formatters";
import { ProductThumbnail } from "../products/ProductThumbnail";

export function ProductSelector({
  products,
  onSelect,
}: {
  products: Product[];
  onSelect: (product: Product) => void;
}) {
  return (
    <div
      aria-label="Produtos disponíveis"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3"
    >
      {products.map((product) => (
        <button
          className="grid min-h-28 content-center justify-items-center gap-1.5 rounded-[0.9rem] border-2 border-[#dce5dd] bg-white px-3 py-4 text-center text-base font-bold text-[#23372a] transition hover:border-[#4a7957] hover:bg-[#e8f2ea] focus-visible:outline-2 focus-visible:outline-[#2f6840] focus-visible:outline-offset-2 active:scale-[0.98]"
          key={product.id}
          onClick={() => onSelect(product)}
          type="button"
        >
          <ProductThumbnail
            alt={product.name}
            category={product.category}
            imageUrl={product.imageUrl}
            size="lg"
          />
          <span className="leading-snug font-bold">{product.name}</span>
          <strong className="text-sm font-bold text-[#2f6840]">
            {formatCurrency(product.priceCents)}
          </strong>
          <span className="rounded-full bg-[#f5f7f4] px-2 py-0.5 text-[11px] font-semibold text-[#617067]">
            {productCategoryLabel(product.category)}
          </span>
          {product.description && (
            <small className="line-clamp-2 text-xs font-medium text-[#617067]">
              {product.description}
            </small>
          )}
        </button>
      ))}
    </div>
  );
}
