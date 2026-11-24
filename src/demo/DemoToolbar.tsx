import { Eye, EyeOff, RotateCcw, Sparkles } from "lucide-react";
import { useDemo } from "./demoContext";

export function DemoToolbar() {
  const {
    cleanMode,
    demoRole,
    resetDemo,
    setDemoRole,
    setToolbarHidden,
    toolbarHidden,
  } = useDemo();

  if (cleanMode) {
    return null;
  }

  if (toolbarHidden) {
    return (
      <button
        aria-label="Mostrar barra de controles da demo"
        className="no-print fixed right-3 bottom-20 z-30 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#4a7957]/50 bg-[#17211b]/95 px-3 py-1.5 text-xs font-bold text-[#e8f2ea] shadow-lg backdrop-blur-md transition hover:bg-[#24372b]"
        onClick={() => setToolbarHidden(false)}
        title="Mostrar barra de controles da demo"
        type="button"
      >
        <Eye aria-hidden="true" size={14} />
        <span>Demo</span>
      </button>
    );
  }

  return (
    <div
      aria-label="Controles do modo de demonstração"
      className="no-print sticky top-0 z-30 border-b border-[#2c4234] bg-[#1f3126] px-3 py-2 text-[#f5f7f4] sm:px-6"
      role="region"
    >
      <div className="mx-auto flex max-w-[70rem] flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#2f6840] px-2.5 py-0.5 text-[11px] font-extrabold tracking-[0.04em] text-white uppercase">
            <Sparkles aria-hidden="true" size={12} />
            <span>Modo Demo</span>
          </span>
          <span className="hidden text-xs text-[#b8c5bb] md:inline">
            Dados locais fictícios · Nenhuma requisição ao servidor
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div
            aria-label="Perfil da demonstração"
            className="inline-flex rounded-lg border border-[#3a5543] bg-[#142019] p-0.5"
            role="group"
          >
            <button
              aria-pressed={demoRole === "admin"}
              className={`min-h-7 rounded-md px-2.5 py-1 text-xs font-bold transition ${
                demoRole === "admin"
                  ? "bg-[#2f6840] text-white shadow-xs"
                  : "text-[#b8c5bb] hover:text-white"
              }`}
              onClick={() => setDemoRole("admin")}
              type="button"
            >
              Admin
            </button>
            <button
              aria-pressed={demoRole === "daily_operator"}
              className={`min-h-7 rounded-md px-2.5 py-1 text-xs font-bold transition ${
                demoRole === "daily_operator"
                  ? "bg-[#2f6840] text-white shadow-xs"
                  : "text-[#b8c5bb] hover:text-white"
              }`}
              onClick={() => setDemoRole("daily_operator")}
              type="button"
            >
              Operador
            </button>
          </div>

          <button
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#3a5543] bg-[#17211b] px-2.5 py-1 text-xs font-bold text-[#d7eadb] transition hover:border-[#4a7957] hover:bg-[#23372a]"
            onClick={resetDemo}
            title="Restaurar dados iniciais da demonstração"
            type="button"
          >
            <RotateCcw aria-hidden="true" size={13} />
            <span>Resetar</span>
          </button>

          <button
            aria-label="Ocultar barra de demonstração"
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-transparent px-2 py-1 text-xs font-bold text-[#b8c5bb] transition hover:bg-white/10 hover:text-white"
            onClick={() => setToolbarHidden(true)}
            title="Ocultar barra para visualização limpa"
            type="button"
          >
            <EyeOff aria-hidden="true" size={13} />
            <span className="hidden sm:inline">Ocultar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
