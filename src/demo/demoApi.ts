import { ApiError } from "../api/client";
import type {
  ClientServiceRecordsFilterType,
  CreateClientInput,
  CreateClientPackInput,
  CreateExpenseInput,
  CreateProductInput,
  CreateProductSaleInput,
  CreateServiceRecordInput,
  Period,
  ProductCategory,
  UpdateClientInput,
  UpdateProductInput,
} from "../api/types";
import { getToday } from "../lib/formatters";
import { demoStore } from "./demoStore";

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function parseJsonBody<T>(body: BodyInit | null | undefined): T {
  if (typeof body !== "string") {
    return {} as T;
  }
  return JSON.parse(body) as T;
}

function parseOptionalInt(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function isValidPeriod(value: string | null): value is Period {
  return (
    value === "week" ||
    value === "month" ||
    value === "quarter" ||
    value === "semester" ||
    value === "year"
  );
}

export async function handleDemoRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const isMutation = method !== "GET";
  await wait(isMutation ? 140 : 75);

  const url = new URL(path, "http://demo.local");
  const pathname = url.pathname;
  const search = url.searchParams;

  const profilePath = import.meta.env.VITE_PROFILE_PATH?.trim() || "/me";
  if (method === "GET" && pathname === profilePath) {
    return demoStore.getCurrentUserProfile() as T;
  }

  if (method === "GET" && pathname === "/service-types") {
    return demoStore.listServiceTypes() as T;
  }

  if (method === "GET" && pathname === "/service-records") {
    return demoStore.listServiceRecords(search.get("date") ?? getToday()) as T;
  }

  if (method === "POST" && pathname === "/service-records") {
    const payload = parseJsonBody<CreateServiceRecordInput>(options.body);
    return demoStore.createServiceRecord(payload) as T;
  }

  const cancelRecordMatch = pathname.match(
    /^\/service-records\/([^/]+)\/cancel$/,
  );
  if (method === "PATCH" && cancelRecordMatch) {
    const payload = parseJsonBody<{ reason?: string }>(options.body);
    return demoStore.cancelServiceRecord(
      decodeURIComponent(cancelRecordMatch[1]),
      payload.reason,
    ) as T;
  }

  if (method === "GET" && pathname === "/clients") {
    return demoStore.listClients({
      q: search.get("q") ?? undefined,
      limit: parseOptionalInt(search.get("limit")),
      offset: parseOptionalInt(search.get("offset")),
    }) as T;
  }

  if (method === "POST" && pathname === "/clients") {
    const payload = parseJsonBody<CreateClientInput>(options.body);
    return demoStore.createClient(payload) as T;
  }

  const clientRecordsMatch = pathname.match(
    /^\/clients\/([^/]+)\/service-records$/,
  );
  if (method === "GET" && clientRecordsMatch) {
    const filterType = search.get("type") as ClientServiceRecordsFilterType | null;
    const includeCanceledRaw = search.get("includeCanceled");
    return demoStore.listClientServiceRecords(
      decodeURIComponent(clientRecordsMatch[1]),
      {
        type: filterType ?? undefined,
        includeCanceled:
          includeCanceledRaw === "true"
            ? true
            : includeCanceledRaw === "false"
              ? false
              : undefined,
        limit: parseOptionalInt(search.get("limit")),
        offset: parseOptionalInt(search.get("offset")),
      },
    ) as T;
  }

  const clientPacksMatch = pathname.match(/^\/clients\/([^/]+)\/packs$/);
  if (method === "GET" && clientPacksMatch) {
    return demoStore.listClientPacks(
      decodeURIComponent(clientPacksMatch[1]),
    ) as T;
  }

  const singleClientMatch = pathname.match(/^\/clients\/([^/]+)$/);
  if (singleClientMatch) {
    const clientId = decodeURIComponent(singleClientMatch[1]);
    if (method === "GET") {
      return demoStore.getClient(clientId) as T;
    }
    if (method === "PATCH") {
      const payload = parseJsonBody<UpdateClientInput>(options.body);
      return demoStore.updateClient(clientId, payload) as T;
    }
  }

  if (method === "GET" && pathname === "/pack-plans") {
    return demoStore.listPackPlans() as T;
  }

  if (method === "POST" && pathname === "/client-packs") {
    const payload = parseJsonBody<CreateClientPackInput>(options.body);
    return demoStore.createClientPack(payload) as T;
  }

  const cancelPackMatch = pathname.match(/^\/client-packs\/([^/]+)\/cancel$/);
  if (method === "PATCH" && cancelPackMatch) {
    const payload = parseJsonBody<{ reason?: string }>(options.body);
    return demoStore.cancelClientPack(
      decodeURIComponent(cancelPackMatch[1]),
      payload.reason,
    ) as T;
  }

  const singlePackMatch = pathname.match(/^\/client-packs\/([^/]+)$/);
  if (method === "GET" && singlePackMatch) {
    return demoStore.getClientPack(decodeURIComponent(singlePackMatch[1])) as T;
  }

  if (method === "GET" && pathname === "/expenses") {
    return demoStore.listExpenses({
      date: search.get("date") ?? undefined,
      month: search.get("month") ?? undefined,
    }) as T;
  }

  if (method === "POST" && pathname === "/expenses") {
    const payload = parseJsonBody<CreateExpenseInput>(options.body);
    return demoStore.createExpense(payload) as T;
  }

  const expensePaidMatch = pathname.match(/^\/expenses\/([^/]+)\/paid$/);
  if (method === "PATCH" && expensePaidMatch) {
    const payload = parseJsonBody<{ paid?: boolean }>(options.body);
    return demoStore.setExpensePaid(
      decodeURIComponent(expensePaidMatch[1]),
      Boolean(payload.paid),
    ) as T;
  }

  if (method === "GET" && pathname === "/push/public-key") {
    return { enabled: false, publicKey: null } as T;
  }

  if (method === "GET" && pathname === "/reports/daily") {
    return demoStore.getDailyReport(search.get("date") ?? getToday()) as T;
  }

  if (method === "POST" && pathname === "/settlements/daily/close") {
    const payload = parseJsonBody<{ date?: string }>(options.body);
    demoStore.closeDailySettlement(payload.date ?? getToday());
    return undefined as T;
  }

  if (method === "GET" && pathname === "/reports/periodic") {
    const periodParam = search.get("period");
    const period: Period = isValidPeriod(periodParam) ? periodParam : "month";
    return demoStore.getPeriodicReport(
      period,
      search.get("date") ?? getToday(),
      search.get("untilDate") ?? undefined,
    ) as T;
  }

  if (method === "GET" && pathname === "/products") {
    const categoryParam = search.get("category") as ProductCategory | null;
    return demoStore.listProducts({
      category: categoryParam ?? undefined,
      q: search.get("q") ?? undefined,
      includeInactive: search.get("includeInactive") === "true",
    }) as T;
  }

  if (method === "POST" && pathname === "/products") {
    const payload = parseJsonBody<CreateProductInput>(options.body);
    return demoStore.createProduct(payload) as T;
  }

  const productImageMatch = pathname.match(/^\/products\/([^/]+)\/image$/);
  if (productImageMatch) {
    const productId = decodeURIComponent(productImageMatch[1]);
    if (method === "PUT") {
      const formData = options.body instanceof FormData ? options.body : null;
      const fileEntry = formData?.get("file");
      if (!(fileEntry instanceof Blob)) {
        throw new ApiError("Arquivo de imagem não informado.", 400);
      }
      return (await demoStore.uploadProductImage(productId, fileEntry)) as T;
    }
    if (method === "DELETE") {
      return demoStore.deleteProductImage(productId) as T;
    }
  }

  const singleProductMatch = pathname.match(/^\/products\/([^/]+)$/);
  if (method === "PATCH" && singleProductMatch) {
    const payload = parseJsonBody<UpdateProductInput>(options.body);
    return demoStore.updateProduct(
      decodeURIComponent(singleProductMatch[1]),
      payload,
    ) as T;
  }

  if (method === "GET" && pathname === "/product-sales") {
    return demoStore.listProductSales(search.get("date") ?? getToday()) as T;
  }

  if (method === "POST" && pathname === "/product-sales") {
    const payload = parseJsonBody<CreateProductSaleInput>(options.body);
    return demoStore.createProductSale(payload) as T;
  }

  const cancelProductSaleMatch = pathname.match(
    /^\/product-sales\/([^/]+)\/cancel$/,
  );
  if (method === "PATCH" && cancelProductSaleMatch) {
    const payload = parseJsonBody<{ reason?: string }>(options.body);
    return demoStore.cancelProductSale(
      decodeURIComponent(cancelProductSaleMatch[1]),
      payload.reason,
    ) as T;
  }

  throw new ApiError(
    `Endpoint não suportado no modo demo: ${method} ${pathname}`,
    404,
  );
}
