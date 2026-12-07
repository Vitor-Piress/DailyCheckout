import { LayoutDashboard, Scissors, Users } from "lucide-react";
import { LayoutGroup } from "motion/react";
import { NavLink } from "react-router-dom";
import { prefetchRoute } from "../../api/prefetch";
import { useQueryScope } from "../../api/queryClient";
import { useAuth } from "../../auth/authContext";
import { useDemo } from "../../demo/demoContext";
import { NavActivePill, NavAnimatedIcon } from "../ui/NavActivePill";

export function Navigation() {
  const { basePath } = useDemo();
  const { role } = useAuth();
  const scope = useQueryScope();
  const navItems = [
    { to: basePath || "/", label: "Operação", icon: Scissors, end: true },
    { to: `${basePath}/clientes`, label: "Clientes", icon: Users, end: false },
    {
      to: `${basePath}/gestao`,
      label: "Gestão",
      icon: LayoutDashboard,
      end: false,
    },
  ] as const;

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-[#dce5dd] bg-white/95 px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-0.5rem_1.5rem_rgb(23_33_27/6%)] backdrop-blur-xl sm:px-4 sm:pt-2.5 sm:pb-[calc(0.625rem+env(safe-area-inset-bottom))]"
    >
      <LayoutGroup id="bottom-navigation">
        <div className="mx-auto grid max-w-[30rem] grid-cols-3 gap-1.5 sm:flex sm:max-w-none sm:justify-center sm:gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                className={({ isActive }) =>
                  `group relative flex min-h-12 items-center justify-center rounded-xl px-2 text-xs font-bold transition-colors duration-200 select-none sm:min-w-36 ${
                    isActive
                      ? "text-[#2f6840]"
                      : "text-[#617067] hover:bg-[#f5f7f4]/80 hover:text-[#2f6840]"
                  }`
                }
                end={item.end}
                key={item.to}
                onMouseEnter={() => prefetchRoute(item.to, { scope, role })}
                onTouchStart={() => prefetchRoute(item.to, { scope, role })}
                to={item.to}
              >
                {({ isActive }) => (
                  <>
                    {isActive && <NavActivePill layoutId="bottom-nav" />}
                    <span className="relative z-10 flex items-center justify-center gap-1.5 transition-transform duration-150 group-active:scale-[0.97]">
                      <NavAnimatedIcon isActive={isActive}>
                        <Icon
                          aria-hidden="true"
                          size={20}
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
        </div>
      </LayoutGroup>
    </nav>
  );
}
