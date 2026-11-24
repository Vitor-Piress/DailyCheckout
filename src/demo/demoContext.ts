import { createContext, useContext } from "react";
import type { UserRole } from "../auth/roles";

export type DemoContextValue = {
  isDemo: boolean;
  basePath: string;
  demoRole: UserRole;
  setDemoRole: (role: UserRole) => void;
  resetDemo: () => void;
  resetVersion: number;
  toolbarHidden: boolean;
  setToolbarHidden: (hidden: boolean) => void;
  cleanMode: boolean;
};

const defaultDemoContext: DemoContextValue = {
  isDemo: false,
  basePath: "",
  demoRole: "admin",
  setDemoRole: () => {},
  resetDemo: () => {},
  resetVersion: 0,
  toolbarHidden: false,
  setToolbarHidden: () => {},
  cleanMode: false,
};

export const DemoContext = createContext<DemoContextValue>(defaultDemoContext);

export function useDemo(): DemoContextValue {
  return useContext(DemoContext);
}

export function isDemoPathname(pathname: string): boolean {
  return pathname === "/demo" || pathname.startsWith("/demo/");
}
