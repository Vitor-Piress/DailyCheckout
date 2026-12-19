import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { Toaster } from "sonner";

export function AppToaster() {
  return (
    <Toaster
      closeButton
      containerAriaLabel="Notificações"
      duration={4000}
      icons={{
        success: (
          <CheckCircle2 aria-hidden="true" className="text-[#2f6840]" size={18} />
        ),
        error: (
          <AlertCircle aria-hidden="true" className="text-[#a83e3e]" size={18} />
        ),
        info: <Info aria-hidden="true" className="text-[#2f6840]" size={18} />,
        close: <X aria-hidden="true" size={14} />,
      }}
      mobileOffset={{
        top: "calc(0.75rem + env(safe-area-inset-top))",
        left: "0.75rem",
        right: "0.75rem",
      }}
      offset="calc(0.75rem + env(safe-area-inset-top))"
      position="top-center"
      toastOptions={{
        closeButtonAriaLabel: "Fechar notificação",
        style: {
          fontFamily: "inherit",
        },
        classNames: {
          toast:
            "dc-toast rounded-xl border border-[#dce5dd] bg-white px-4 py-3 text-sm font-semibold text-[#17211b] shadow-[0_0.75rem_2rem_rgb(23_33_27/16%)]",
          title: "text-sm font-bold leading-snug",
          description: "text-xs font-medium leading-snug text-[#4b5a50]",
          success: "!border-[#bfe0c6] !bg-[#e8f2ea] !text-[#245c35]",
          error: "!border-[#efd2d2] !bg-[#fbeaea] !text-[#a83e3e]",
          info: "!border-[#c8d6ca] !bg-white !text-[#17211b]",
          actionButton:
            "!rounded-lg !bg-[#2f6840] !px-3 !py-1.5 !text-xs !font-bold !text-white hover:!bg-[#245432]",
          cancelButton:
            "!rounded-lg !border !border-[#dce5dd] !bg-white !px-3 !py-1.5 !text-xs !font-bold !text-[#34443a]",
          closeButton:
            "!border-[#dce5dd] !bg-white !text-[#617067] hover:!bg-[#f5f7f4] hover:!text-[#17211b]",
        },
      }}
      visibleToasts={3}
    />
  );
}
