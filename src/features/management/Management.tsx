import {
  BarChart3,
  CalendarCheck,
  Eye,
  EyeOff,
  Receipt,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { LayoutGroup } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { prefetchRoute } from "../../api/prefetch";
import { useQueryScope } from "../../api/queryClient";
import { useAuth } from "../../auth/authContext";
import { isAdmin } from "../../auth/roles";
import { Button } from "../../components/ui/Button";
import {
  NavActivePill,
  NavAnimatedIcon,
} from "../../components/ui/NavActivePill";
import { useDemo } from "../../demo/demoContext";
import { useMotionPreference } from "../../ui/motion";
import {
  ManagementPrivacyProvider,
  useManagementPrivacy,
} from "../../ui/privacy";
import type { ManagementOutletContext } from "./managementContext";

export function Management() {
  return (
    <ManagementPrivacyProvider>
      <ManagementContent />
    </ManagementPrivacyProvider>
  );
}

function ManagementContent() {
  const [refreshToken, setRefreshToken] = useState(0);
  const [loadingSections, setLoadingSections] = useState<
    Record<string, boolean>
  >({});
  const [showLeftFade, setShowLeftFade] = useState(false);
  const [showRightFade, setShowRightFade] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  const { role } = useAuth();
  const scope = useQueryScope();
  const { basePath, resetVersion } = useDemo();
  const { animationsEnabled } = useMotionPreference();
  const { hideMonetaryValues, toggleHideMonetaryValues } =
    useManagementPrivacy();
  const location = useLocation();
  const showAdminNav = isAdmin(role);

  const adminNavItems = useMemo(
    () =>
      [
        {
          to: `${basePath}/gestao/diario`,
          label: "Diário",
          icon: CalendarCheck,
        },
        {
          to: `${basePath}/gestao/insights`,
          label: "Insights",
          icon: TrendingUp,
        },
        {
          to: `${basePath}/gestao/produtos`,
          label: "Produtos",
          icon: ShoppingBag,
        },
        {
          to: `${basePath}/gestao/despesas`,
          label: "Despesas",
          icon: Receipt,
        },
        {
          to: `${basePath}/gestao/relatorios`,
          label: "Relatórios",
          icon: BarChart3,
        },
      ] as const,
    [basePath],
  );

  const updateEdgeFades = useCallback(() => {
    const nav = navRef.current;
    if (!nav) return;
    const hasOverflow = nav.scrollWidth > nav.clientWidth + 2;
    setShowLeftFade(hasOverflow && nav.scrollLeft > 4);
    setShowRightFade(
      hasOverflow && nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4,
    );
  }, []);

  useEffect(() => {
    if (!showAdminNav) return;
    updateEdgeFades();
    window.addEventListener("resize", updateEdgeFades);
    return () => window.removeEventListener("resize", updateEdgeFades);
  }, [showAdminNav, updateEdgeFades]);

  useEffect(() => {
    if (!showAdminNav) return;
    const nav = navRef.current;
    const activeItem = adminNavItems.find((item) =>
      location.pathname.startsWith(item.to),
    );
    const activeEl = activeItem ? tabRefs.current[activeItem.to] : null;
    if (nav && activeEl && nav.scrollWidth > nav.clientWidth + 2) {
      activeEl.scrollIntoView({
        behavior: animationsEnabled ? "smooth" : "auto",
        inline: "center",
        block: "nearest",
      });
    }
    const timer = window.setTimeout(updateEdgeFades, 180);
    return () => window.clearTimeout(timer);
  }, [
    adminNavItems,
    animationsEnabled,
    location.pathname,
    showAdminNav,
    updateEdgeFades,
  ]);

  const refreshing = Object.values(loadingSections).some(Boolean);

  const setSectionLoading = useCallback(
    (sectionId: string, isLoading: boolean) => {
      setLoadingSections((current) => {
        const wasLoading = Boolean(current[sectionId]);
        if (wasLoading === isLoading) {
          return current;
        }
        if (!isLoading) {
          const next = { ...current };
          delete next[sectionId];
          return next;
        }
        return { ...current, [sectionId]: true };
      });
    },
    [],
  );

  const outletContext = useMemo<ManagementOutletContext>(
    () => ({ refreshToken: refreshToken + resetVersion, setSectionLoading }),
    [refreshToken, resetVersion, setSectionLoading],
  );

  function refreshManagement() {
    if (refreshing) return;
    setRefreshToken((current) => current + 1);
  }

  return (
    <section className="grid min-w-0 gap-4 sm:gap-6">
      <div className="flex min-w-0 items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[var(--dc-brand-text)]">
            Acompanhamento
          </p>
          <h1 className="mb-1 text-[clamp(1.65rem,6.5vw,2.4rem)] font-bold leading-tight tracking-[-0.04em] text-[var(--dc-text)]">
            Gestão
          </h1>
          <p className="m-0 max-w-[34rem] text-xs text-[var(--dc-text-muted)] sm:text-base">
            Consulte os registros e acompanhe os resultados do negócio.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            aria-label={
              hideMonetaryValues
                ? "Mostrar valores monetários"
                : "Ocultar valores monetários"
            }
            aria-pressed={hideMonetaryValues}
            className={`!min-h-10 h-10 flex shrink-0 items-center justify-center gap-1.5 px-3 text-xs whitespace-nowrap sm:!min-h-11 sm:h-11 sm:px-3.5 sm:text-sm ${
              hideMonetaryValues
                ? "!border-[var(--dc-brand-border)] !bg-[var(--dc-brand-soft)] !text-[var(--dc-brand-text)]"
                : ""
            }`}
            onClick={toggleHideMonetaryValues}
            title={
              hideMonetaryValues
                ? "Mostrar valores monetários"
                : "Ocultar valores monetários"
            }
            type="button"
            variant="secondary"
          >
            {hideMonetaryValues ? (
              <EyeOff aria-hidden="true" size={16} />
            ) : (
              <Eye aria-hidden="true" size={16} />
            )}
          </Button>
          <Button
            aria-busy={refreshing}
            aria-label={
              refreshing
                ? "Atualizando dados da Gestão"
                : "Atualizar dados da Gestão"
            }
            className="!min-h-10 h-10 flex shrink-0 items-center gap-1.5 px-3 text-xs whitespace-nowrap shadow-[0_0.25rem_0.75rem_rgb(47_104_64/18%)] sm:!min-h-11 sm:h-11 sm:px-3.5 sm:text-sm"
            disabled={refreshing}
            onClick={refreshManagement}
            title={refreshing ? "Atualizando dados..." : "Atualizar dados"}
            type="button"
          >
            <RefreshCw
              aria-hidden="true"
              className={refreshing ? "animate-spin" : ""}
              size={16}
            />
            <span className="hidden min-[380px]:inline">Atualizar</span>
          </Button>
        </div>
      </div>

      {showAdminNav && (
        <LayoutGroup id="management-sub-navigation">
          <div className="relative overflow-hidden rounded-2xl border border-[var(--dc-border)] bg-[var(--dc-surface)] p-1 shadow-[0_0.35rem_1rem_rgb(23_33_27/4%)] sm:p-1.5">
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 left-0 z-20 w-7 transition-opacity duration-200 sm:hidden ${
                showLeftFade ? "opacity-100" : "opacity-0"
              }`}
              style={{
                background:
                  "linear-gradient(to right, var(--dc-surface) 22%, transparent)",
              }}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 right-0 z-20 w-8 transition-opacity duration-200 sm:hidden ${
                showRightFade ? "opacity-100" : "opacity-0"
              }`}
              style={{
                background:
                  "linear-gradient(to left, var(--dc-surface) 22%, transparent)",
              }}
            />
            <nav
              aria-label="Seções da gestão"
              className="no-scrollbar flex min-w-0 snap-x items-center gap-1 overflow-x-auto whitespace-nowrap px-0.5 py-0.5 sm:grid sm:grid-cols-5 sm:gap-1.5 sm:overflow-visible sm:px-0 sm:py-0"
              onScroll={updateEdgeFades}
              ref={navRef}
            >
              {adminNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    className={({ isActive }) =>
                      `group relative inline-flex min-h-11 shrink-0 snap-center items-center justify-center rounded-xl px-3.5 py-2.5 text-xs leading-tight font-bold whitespace-nowrap transition-colors duration-200 select-none sm:flex sm:w-full sm:min-w-0 sm:px-2 sm:text-sm ${
                        isActive
                          ? "text-[var(--dc-brand-text)]"
                          : "text-[var(--dc-text-muted)] hover:bg-[var(--dc-surface-hover)] hover:text-[var(--dc-brand-text)]"
                      }`
                    }
                    key={item.to}
                    onMouseEnter={() => prefetchRoute(item.to, { scope, role })}
                    onTouchStart={() => prefetchRoute(item.to, { scope, role })}
                    ref={(el) => {
                      tabRefs.current[item.to] = el;
                    }}
                    to={item.to}
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <NavActivePill layoutId="management-nav" />
                        )}
                        <span className="relative z-10 inline-flex items-center justify-center gap-1.5 transition-transform duration-150 group-active:scale-[0.97]">
                          <NavAnimatedIcon isActive={isActive}>
                            <Icon
                              aria-hidden="true"
                              size={16}
                              strokeWidth={isActive ? 2.2 : 1.9}
                            />
                          </NavAnimatedIcon>
                          <span>{item.label}</span>
                        </span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </LayoutGroup>
      )}

      <div className="motion-content min-w-0">
        <Outlet context={outletContext} />
      </div>
    </section>
  );
}
