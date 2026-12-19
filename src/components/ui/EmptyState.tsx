import type { ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./IconButton";

export function EmptyState({
  icon,
  title,
  children,
  action,
  variant = "default",
  onClose,
}: {
  icon?: ReactNode;
  title?: string;
  children: ReactNode;
  action?: ReactNode;
  variant?: "default" | "error";
  onClose?: () => void;
}) {
  const isError = variant === "error";
  return (
    <div
      className={`relative grid justify-items-center gap-2.5 rounded-2xl border bg-white px-5 py-13 text-center shadow-[0_0.5rem_1.5rem_rgb(23_33_27/5%)] ${
        isError
          ? "border-[#efd2d2] text-[#a83e3e]"
          : "border-[#dce5dd] text-[#4a7957]"
      }`}
      role={isError ? "alert" : undefined}
    >
      {icon}
      {title && <h2 className="m-0 text-base leading-tight">{title}</h2>}
      <p className="m-0 max-w-[30rem] text-[#617067]">{children}</p>
      {action && <div className="mt-1">{action}</div>}
      {onClose && (
        <IconButton
          aria-label="Fechar aviso"
          className="absolute right-3 top-3 h-8 w-8 rounded-[0.45rem] border-0 bg-transparent hover:bg-black/10"
          icon={<X size={18} />}
          onClick={onClose}
          type="button"
        />
      )}
    </div>
  );
}
