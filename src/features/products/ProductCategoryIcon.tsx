import { CupSoda, Shirt, Sparkles, Tag, Watch } from "lucide-react";
import type { ProductCategory } from "../../api/types";

export function ProductCategoryIcon({
  category,
  className,
  size = 20,
  strokeWidth = 1.8,
}: {
  category: ProductCategory;
  className?: string;
  size?: number;
  strokeWidth?: number;
}) {
  switch (category) {
    case "pomade":
      return (
        <Sparkles
          aria-hidden="true"
          className={className}
          size={size}
          strokeWidth={strokeWidth}
        />
      );
    case "beverage":
      return (
        <CupSoda
          aria-hidden="true"
          className={className}
          size={size}
          strokeWidth={strokeWidth}
        />
      );
    case "apparel":
      return (
        <Shirt
          aria-hidden="true"
          className={className}
          size={size}
          strokeWidth={strokeWidth}
        />
      );
    case "watch":
      return (
        <Watch
          aria-hidden="true"
          className={className}
          size={size}
          strokeWidth={strokeWidth}
        />
      );
    default:
      return (
        <Tag
          aria-hidden="true"
          className={className}
          size={size}
          strokeWidth={strokeWidth}
        />
      );
  }
}
