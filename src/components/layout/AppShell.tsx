import {
  Accessibility,
  Bell,
  BellOff,
  ChevronDown,
  LogOut,
  Moon,
  Sun,
} from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Outlet } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../../auth/authContext";
import { isAdmin } from "../../auth/roles";
import { useDemo } from "../../demo/demoContext";
import {
  disablePushNotifications,
  enablePushNotifications,
  getExistingPushSubscription,
  isPushSupported,
} from "../../lib/pushNotifications";
import { useMotionPreference } from "../../ui/motion";
import { useTheme } from "../../ui/theme";
import { Navigation } from "./Navigation";
import { SignatureFooter } from "./SignatureFooter";

const logo = "/favicon.svg";

export function AppShell({ children }: { children?: ReactNode }) {
  const { role, signOut, user } = useAuth();
  const { cleanMode, isDemo } = useDemo();
  const { animationsEnabled, toggleAnimations } = useMotionPreference();
  const { isDark, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const canConfigurePush = isAdmin(role) && !isDemo;

  useEffect(() => {
    if (!canConfigurePush || !isPushSupported()) {
      return;
    }
    let active = true;
    void getExistingPushSubscription()
      .then((sub) => {
        if (active) {
          setPushEnabled(Boolean(sub));
        }
      })
      .catch(() => {
        // Ignore registration check errors silently here.
      });
    return () => {
      active = false;
    };
  }, [canConfigurePush]);

  async function handleTogglePush() {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      if (pushEnabled) {
        await disablePushNotifications();
        setPushEnabled(false);
        toast.success("Notificações push desativadas.");
      } else {
        const result = await enablePushNotifications();
        if (result.ok) {
          setPushEnabled(true);
          toast.success("Notificações push ativadas para este dispositivo.");
        } else {
          toast.error(result.message, { duration: 6000 });
        }
      }
    } catch {
      toast.error("Não foi possível atualizar as notificações push.", {
        duration: 6000,
      });
    } finally {
      setPushBusy(false);
    }
  }

  const displayName = user?.name?.trim() || user?.email || "usuário";
  const firstName = displayName.split(/\s+/)[0] || displayName;
  const initial = firstName.charAt(0).toLocaleUpperCase("pt-BR");
  const showEmail = Boolean(user?.email && user.email !== displayName);

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        menuRef.current &&
        event.target instanceof Node &&
        !menuRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div
      className={isDemo ? "flex flex-1 flex-col" : "flex min-h-screen flex-col"}
    >
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--dc-border)] bg-[var(--dc-header-glass)] px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] text-[var(--dc-text)] backdrop-blur-md transition-colors sm:gap-4 sm:px-8 sm:pb-3.5 sm:pt-[calc(0.9rem+env(safe-area-inset-top))]">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[0.7rem] bg-[#16261e] shadow-[0_2px_8px_rgb(22_38_30/18%)]">
            <img
              alt="Logo da barbearia"
              className="h-8 w-8 object-contain"
              height="32"
              src={logo}
              width="32"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-extrabold tracking-[-0.02em] text-[var(--dc-text)] sm:text-[0.95rem]">
              Barbearia Pires
            </span>
            <span className="block truncate text-xs font-semibold text-[var(--dc-text-muted)]">
              <span className="sm:hidden">{firstName}</span>
              <span className="hidden sm:inline">{displayName}</span>
            </span>
          </div>
        </div>

        <div className="relative shrink-0" ref={menuRef}>
          <button
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="Abrir menu de preferências e conta"
            className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-xl border border-[var(--dc-border-strong)] bg-[var(--dc-surface)] px-2 py-1 text-xs font-semibold text-[var(--dc-text)] transition-colors hover:border-[var(--dc-brand-border)] hover:bg-[var(--dc-brand-soft)] focus-visible:outline-2 focus-visible:outline-[var(--dc-brand)] focus-visible:outline-offset-2 sm:px-2.5"
            onClick={() => setMenuOpen((current) => !current)}
            type="button"
          >
            <span
              aria-hidden="true"
              className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-xs font-bold text-[var(--dc-brand-text)]"
            >
              {initial}
            </span>
            <span className="hidden sm:inline">Conta</span>
            <ChevronDown
              aria-hidden="true"
              className={`text-[var(--dc-text-muted)] transition-transform duration-150 ${
                menuOpen ? "rotate-180" : ""
              }`}
              size={15}
            />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <m.div
                animate={{ opacity: 1, y: 0, scaleY: 1 }}
                className="absolute right-0 top-full z-50 mt-2 w-60 origin-top-right rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-1.5 text-[var(--dc-text)] shadow-xl will-change-transform"
                exit={
                  animationsEnabled
                    ? { opacity: 0, y: -10, scaleY: 0.9 }
                    : { opacity: 0 }
                }
                initial={
                  animationsEnabled
                    ? { opacity: 0, y: -10, scaleY: 0.9 }
                    : false
                }
                role="menu"
                transition={
                  animationsEnabled
                    ? { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                    : { duration: 0 }
                }
              >
              <div className="border-b border-[var(--dc-border)] px-3 py-2.5">
                <p className="m-0 truncate text-sm font-bold text-[var(--dc-text)]">
                  {displayName}
                </p>
                {showEmail && (
                  <p className="m-0 truncate text-xs text-[var(--dc-text-muted)]">
                    {user?.email}
                  </p>
                )}
              </div>

              <div className="grid gap-0.5 py-1">
                <button
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--dc-text)] transition-colors hover:bg-[var(--dc-surface-hover)] focus-visible:outline-2 focus-visible:outline-[var(--dc-brand)]"
                  onClick={toggleTheme}
                  role="menuitem"
                  type="button"
                >
                  <span className="inline-flex items-center gap-2.5">
                    {isDark ? (
                      <Sun
                        aria-hidden="true"
                        className="text-[var(--dc-brand-text)]"
                        size={16}
                      />
                    ) : (
                      <Moon
                        aria-hidden="true"
                        className="text-[var(--dc-brand-text)]"
                        size={16}
                      />
                    )}
                    <span>{isDark ? "Modo claro" : "Modo escuro"}</span>
                  </span>
                  <span className="rounded-md border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--dc-text-muted)]">
                    {isDark ? "Escuro" : "Claro"}
                  </span>
                </button>

                <button
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--dc-text)] transition-colors hover:bg-[var(--dc-surface-hover)] focus-visible:outline-2 focus-visible:outline-[var(--dc-brand)]"
                  onClick={toggleAnimations}
                  role="menuitem"
                  type="button"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Accessibility
                      aria-hidden="true"
                      className="text-[var(--dc-brand-text)]"
                      size={16}
                    />
                    <span>Animações</span>
                  </span>
                  <span className="rounded-md border border-[var(--dc-border)] bg-[var(--dc-surface-muted)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--dc-text-muted)]">
                    {animationsEnabled ? "On" : "Off"}
                  </span>
                </button>

                {canConfigurePush && (
                  <button
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--dc-text)] transition-colors hover:bg-[var(--dc-surface-hover)] focus-visible:outline-2 focus-visible:outline-[var(--dc-brand)] disabled:cursor-wait disabled:opacity-60"
                    disabled={pushBusy}
                    onClick={() => void handleTogglePush()}
                    role="menuitem"
                    type="button"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      {pushEnabled ? (
                        <Bell
                          aria-hidden="true"
                          className="text-[var(--dc-brand-text)]"
                          size={16}
                        />
                      ) : (
                        <BellOff
                          aria-hidden="true"
                          className="text-[var(--dc-text-muted)]"
                          size={16}
                        />
                      )}
                      <span>Notificações</span>
                    </span>
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${
                        pushEnabled
                          ? "border-[var(--dc-brand-border)] bg-[var(--dc-brand-soft)] text-[var(--dc-brand-text)]"
                          : "border-[var(--dc-border)] bg-[var(--dc-surface-muted)] text-[var(--dc-text-muted)]"
                      }`}
                    >
                      {pushEnabled ? "Ativo" : "Inativo"}
                    </span>
                  </button>
                )}
              </div>

              <div className="my-1 border-t border-[var(--dc-border)]" />

              <button
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--dc-danger)] transition-colors hover:bg-[var(--dc-danger-soft)] focus-visible:outline-2 focus-visible:outline-[var(--dc-danger)]"
                onClick={() => {
                  setMenuOpen(false);
                  void signOut();
                }}
                role="menuitem"
                type="button"
              >
                <LogOut aria-hidden="true" size={16} />
                <span>{isDemo && !cleanMode ? "Sair da demo" : "Sair"}</span>
              </button>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[70rem] flex-1 flex-col px-4 pt-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-10 sm:pb-[calc(6.5rem+env(safe-area-inset-bottom))]">
        <div className="motion-page flex-1">{children ?? <Outlet />}</div>
        <SignatureFooter className="mt-10 pt-2" />
      </main>
      <Navigation />
    </div>
  );
}
