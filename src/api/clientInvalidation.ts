import { queryClient } from "./queryClient";

type ClientInvalidationListener = (clientId: string) => void;
type ReportInvalidationListener = () => void;
type ProductInvalidationListener = () => void;

const listeners = new Set<ClientInvalidationListener>();
const reportListeners = new Set<ReportInvalidationListener>();
const productListeners = new Set<ProductInvalidationListener>();

/**
 * Registers a callback invoked whenever client-related queries
 * (`/clients/:id`, `/clients/:id/service-records`, `/clients/:id/packs`)
 * are invalidated after a mutation.
 */
export function subscribeClientInvalidation(
  listener: ClientInvalidationListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Notifies active subscribers and TanStack Query cache to refetch client details,
 * service history, and packs.
 */
export function invalidateClientQueries(clientId?: string | null): void {
  void queryClient.invalidateQueries({ queryKey: ["clients"] });
  void queryClient.invalidateQueries({ queryKey: ["clients-infinite"] });

  if (!clientId) return;

  void queryClient.invalidateQueries({
    predicate: (query) => {
      const [prefix, , targetClientId] = query.queryKey;
      return (
        (prefix === "client" ||
          prefix === "client-packs" ||
          prefix === "client-service-records") &&
        targetClientId === clientId
      );
    },
  });

  for (const listener of listeners) {
    listener(clientId);
  }
}

/**
 * Registers a callback invoked whenever service-record or report queries
 * (`/service-records`, `/reports/daily`, `/reports/periodic`) should refresh.
 */
export function subscribeReportInvalidation(
  listener: ReportInvalidationListener,
): () => void {
  reportListeners.add(listener);
  return () => {
    reportListeners.delete(listener);
  };
}

/**
 * Notifies active management/report views and TanStack Query cache to refetch
 * records and financial summaries.
 */
export function invalidateReportQueries(): void {
  void queryClient.invalidateQueries({ queryKey: ["reports"] });
  void queryClient.invalidateQueries({ queryKey: ["service-records"] });
  void queryClient.invalidateQueries({ queryKey: ["product-sales"] });
  void queryClient.invalidateQueries({ queryKey: ["expenses"] });

  for (const listener of reportListeners) {
    listener();
  }
}

/**
 * Registers a callback invoked whenever product catalog queries (`/products`)
 * should refresh after a create or update mutation.
 */
export function subscribeProductInvalidation(
  listener: ProductInvalidationListener,
): () => void {
  productListeners.add(listener);
  return () => {
    productListeners.delete(listener);
  };
}

/**
 * Notifies active product catalog views and TanStack Query cache to refetch `/products`.
 */
export function invalidateProductQueries(): void {
  void queryClient.invalidateQueries({ queryKey: ["products"] });

  for (const listener of productListeners) {
    listener();
  }
}
