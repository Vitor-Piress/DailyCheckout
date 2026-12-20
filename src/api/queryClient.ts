import { QueryClient } from "@tanstack/react-query";
import { useAuth } from "../auth/authContext";
import type { UserRole } from "../auth/roles";
import { useDemo } from "../demo/demoContext";
import type { ClientServiceRecordsFilterType, Period } from "./types";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function buildQueryScope(input: {
  isDemo: boolean;
  demoRole: UserRole;
  resetVersion: number;
  role: UserRole | null;
}): string {
  if (input.isDemo) {
    return `demo:${input.demoRole}:${input.resetVersion}`;
  }
  return `live:${input.role ?? "anon"}`;
}

export function useQueryScope(): string {
  const { role } = useAuth();
  const { isDemo, demoRole, resetVersion } = useDemo();
  return buildQueryScope({ isDemo, demoRole, resetVersion, role });
}

export const queryKeys = {
  serviceTypes: (scope: string) => ["service-types", scope] as const,
  packPlans: (scope: string) => ["pack-plans", scope] as const,
  products: (scope: string, includeInactive: boolean) =>
    ["products", scope, { includeInactive }] as const,
  productSales: (scope: string, date: string) =>
    ["product-sales", scope, date] as const,
  serviceRecords: (scope: string, date: string) =>
    ["service-records", scope, date] as const,
  dailyReport: (scope: string, date: string) =>
    ["reports", "daily", scope, date] as const,
  periodicReport: (
    scope: string,
    period: Period,
    date: string,
    untilDate?: string,
  ) =>
    untilDate
      ? (["reports", "periodic", scope, period, date, untilDate] as const)
      : (["reports", "periodic", scope, period, date] as const),
  expensesByMonth: (scope: string, month: string) =>
    ["expenses", scope, month] as const,
  clients: (scope: string, q: string, limit: number) =>
    ["clients", scope, { q, limit }] as const,
  clientsInfinite: (scope: string, q: string, limit: number) =>
    ["clients-infinite", scope, { q, limit }] as const,
  client: (scope: string, clientId: string) =>
    ["client", scope, clientId] as const,
  clientPacks: (scope: string, clientId: string) =>
    ["client-packs", scope, clientId] as const,
  clientServiceRecords: (
    scope: string,
    clientId: string,
    params: {
      type: ClientServiceRecordsFilterType;
      includeCanceled: boolean;
      limit: number;
      offset: number;
    },
  ) => ["client-service-records", scope, clientId, params] as const,
};
