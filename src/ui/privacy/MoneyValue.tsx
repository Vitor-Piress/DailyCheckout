import type { ReactNode } from "react";
import { useManagementPrivacy } from "./privacyContext";

export function MoneyValue({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { hideMonetaryValues } = useManagementPrivacy();
  const classes = [
    "dc-money-value",
    hideMonetaryValues ? "dc-privacy-blur" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      aria-label={hideMonetaryValues ? "Valor oculto" : undefined}
      className={classes}
    >
      {children}
    </span>
  );
}
