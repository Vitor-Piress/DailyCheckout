import { useState } from "react";
import type { ProductCategory } from "../../api/types";
import { ProductCategoryIcon } from "./ProductCategoryIcon";

type ThumbnailSize = "sm" | "md" | "lg";

const sizeClasses: Record<ThumbnailSize, string> = {
  sm: "h-10 w-10",
  md: "h-12 w-12",
  lg: "h-16 w-16 sm:h-20 sm:w-20",
};

const iconSizes: Record<ThumbnailSize, number> = {
  sm: 18,
  md: 20,
  lg: 28,
};

export function ProductThumbnail({
  imageUrl,
  alt,
  category,
  size = "md",
  className = "",
}: {
  imageUrl: string | null | undefined;
  alt: string;
  category: ProductCategory;
  size?: ThumbnailSize;
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const canRenderImage = Boolean(imageUrl) && failedUrl !== imageUrl;

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#dce5dd] bg-[#f5f7f4] ${sizeClasses[size]} ${className}`}
    >
      {canRenderImage ? (
        <img
          alt={alt}
          className="h-full w-full object-cover"
          decoding="async"
          loading="lazy"
          onError={() => setFailedUrl(imageUrl ?? null)}
          src={imageUrl ?? undefined}
        />
      ) : (
        <ProductCategoryIcon
          category={category}
          className="text-[#4a7957]"
          size={iconSizes[size]}
          strokeWidth={1.8}
        />
      )}
    </div>
  );
}
