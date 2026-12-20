import type { UserRole } from "../auth/roles";
import { getCurrentMonth, getToday } from "../lib/formatters";
import { getComparisonWindow } from "../lib/periodComparison";
import {
  loadClientsAndPacks,
  loadDailyManagement,
  loadExpenseManagement,
  loadManagement,
  loadManagementInsights,
  loadPeriodicManagement,
  loadProductCatalogManagement,
} from "../routes/routeLoaders";
import {
  getDailyReport,
  getPeriodicReport,
  listClients,
  listExpensesByMonth,
  listProducts,
  listProductSales,
  listServiceRecords,
  listServiceTypes,
} from "./dailyCheckoutApi";
import { queryClient, queryKeys } from "./queryClient";

const CLIENTS_PAGE_LIMIT = 20;

export function prefetchRoute(
  targetPath: string,
  options: { scope: string; role: UserRole | null },
): void {
  const { scope, role } = options;
  const normalized = targetPath.replace(/^\/demo(?=\/|$)/, "") || "/";

  if (normalized === "/clientes") {
    void loadClientsAndPacks();
    void queryClient.prefetchInfiniteQuery({
      queryKey: queryKeys.clientsInfinite(scope, "", CLIENTS_PAGE_LIMIT),
      initialPageParam: 0,
      queryFn: ({ pageParam }) =>
        listClients({ limit: CLIENTS_PAGE_LIMIT, offset: pageParam }),
      getNextPageParam: (lastPage, allPages) => {
        const loadedCount = allPages.reduce(
          (sum, page) => sum + page.items.length,
          0,
        );
        return loadedCount < lastPage.total ? loadedCount : undefined;
      },
      staleTime: 60_000,
    });
    return;
  }

  if (normalized === "/gestao" || normalized === "/gestao/diario") {
    const today = getToday();
    void loadManagement();
    void loadDailyManagement();
    void queryClient.prefetchQuery({
      queryKey: queryKeys.serviceRecords(scope, today),
      queryFn: () => listServiceRecords(today),
      staleTime: 30_000,
    });
    void queryClient.prefetchQuery({
      queryKey: queryKeys.dailyReport(scope, today),
      queryFn: () => getDailyReport(today),
      staleTime: 30_000,
    });
    void queryClient.prefetchQuery({
      queryKey: queryKeys.serviceTypes(scope),
      queryFn: listServiceTypes,
      staleTime: 10 * 60_000,
    });
    if (role === "admin") {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.productSales(scope, today),
        queryFn: () => listProductSales(today),
        staleTime: 30_000,
      });
    }
    return;
  }

  if (normalized === "/gestao/insights") {
    const currentMonth = getCurrentMonth();
    const firstDayOfMonth = `${currentMonth}-01`;
    const comparison = getComparisonWindow("month", firstDayOfMonth, getToday());
    void loadManagementInsights();
    if (role === "admin") {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.periodicReport(
          scope,
          "month",
          firstDayOfMonth,
          comparison.currentUntilDate,
        ),
        queryFn: () =>
          getPeriodicReport(
            "month",
            firstDayOfMonth,
            comparison.currentUntilDate,
          ),
        staleTime: 60_000,
      });
      void queryClient.prefetchQuery({
        queryKey: queryKeys.expensesByMonth(scope, currentMonth),
        queryFn: () => listExpensesByMonth(currentMonth),
        staleTime: 60_000,
      });
    }
    return;
  }

  if (normalized === "/gestao/produtos") {
    void loadProductCatalogManagement();
    if (role === "admin") {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.products(scope, true),
        queryFn: () => listProducts({ includeInactive: true }),
        staleTime: 5 * 60_000,
      });
    }
    return;
  }

  if (normalized === "/gestao/despesas") {
    const month = getCurrentMonth();
    void loadExpenseManagement();
    if (role === "admin") {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.expensesByMonth(scope, month),
        queryFn: () => listExpensesByMonth(month),
        staleTime: 60_000,
      });
    }
    return;
  }

  if (normalized === "/gestao/relatorios") {
    const firstDayOfMonth = `${getCurrentMonth()}-01`;
    void loadPeriodicManagement();
    if (role === "admin") {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.periodicReport(scope, "month", firstDayOfMonth),
        queryFn: () => getPeriodicReport("month", firstDayOfMonth),
        staleTime: 60_000,
      });
    }
  }
}
