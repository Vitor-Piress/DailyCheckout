import { ApiError } from "../api/client";
import {
  invalidateClientQueries,
  invalidateReportQueries,
} from "../api/clientInvalidation";
import type {
  CancelProductSaleResponse,
  CancelServiceRecordResponse,
  Client,
  ClientActivePackSummary,
  ClientPackDetail,
  ClientServiceRecordItem,
  ClientServiceRecordsFilterType,
  ClientServiceRecordsResponse,
  ClientsListResponse,
  ClosedSettlement,
  CreateClientInput,
  CreateClientPackInput,
  CreateExpenseInput,
  CreateProductInput,
  CreateProductSaleInput,
  CreateServiceRecordInput,
  DailyReport,
  DailyReportSettlement,
  DailyUserReportSummary,
  DailyUserServiceSummary,
  Expense,
  ExpensePaymentSummary,
  FlexibleOperatorSummary,
  ListProductsParams,
  OperatorDailyShare,
  PackConsumption,
  PackPlan,
  PaymentMethod,
  PaymentSummary,
  Period,
  PeriodicReport,
  Product,
  ProductCategory,
  ProductCategoryReportItem,
  ProductReportItem,
  ProductSale,
  ServiceRecord,
  ServiceSummary,
  ServiceType,
  SettlementClosureType,
  SettlementDaySummary,
  SettlementOperator,
  UpdateClientInput,
  UpdateProductInput,
  UserProfile,
  UserReportSummary,
} from "../api/types";
import type { UserRole } from "../auth/roles";
import { isLoyaltyEligibleServiceName } from "../features/clients/loyaltyUtils";
import {
  isAllowedProductImageType,
  MAX_PRODUCT_IMAGE_BYTES,
} from "../features/products/productImageUtils";
import { addDaysToIsoDate, getToday } from "../lib/formatters";
import {
  createDemoSeedState,
  DEMO_ADMIN_USER,
  DEMO_OPERATOR_PRIMARY,
  DEMO_OPERATOR_SECONDARY,
  type DemoPersistedPack,
  type DemoPersistedProductSale,
  type DemoPersistedServiceRecord,
  type DemoState,
  type DemoUserAccount,
} from "./demoSeed";

const DEMO_STORAGE_KEY = "dailycheckout:demo:state:v3";

const saoPauloDateFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "America/Sao_Paulo",
});

function toSaoPauloIsoDate(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp.slice(0, 10);
  }
  return saoPauloDateFormatter.format(parsed);
}

function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function toPackSummary(pack: DemoPersistedPack): ClientActivePackSummary {
  return {
    id: pack.id,
    packPlanId: pack.packPlanId,
    planName: pack.planName,
    totalCuts: pack.totalCuts,
    usedCuts: pack.usedCuts,
    remainingCuts: pack.remainingCuts,
    status: pack.status,
    needsRenewal: pack.needsRenewal,
    purchasedAt: pack.purchasedAt,
  };
}

function isValidDemoState(value: unknown): value is DemoState {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<DemoState>;
  return (
    candidate.version === 3 &&
    (candidate.activeRole === "admin" ||
      candidate.activeRole === "daily_operator") &&
    Array.isArray(candidate.serviceTypes) &&
    Array.isArray(candidate.packPlans) &&
    Array.isArray(candidate.products) &&
    Array.isArray(candidate.clients) &&
    Array.isArray(candidate.packs) &&
    Array.isArray(candidate.serviceRecords) &&
    Array.isArray(candidate.productSales) &&
    Array.isArray(candidate.expenses) &&
    typeof candidate.closedSettlements === "object" &&
    candidate.closedSettlements !== null &&
    typeof candidate.nextIds === "object" &&
    candidate.nextIds !== null
  );
}

function buildClosedSnapshotForDate(
  state: DemoState,
  date: string,
  closedAt: string,
  closureType: SettlementClosureType = "manual",
): ClosedSettlement {
  const calculation = calculateDailySettlement(state, date);
  return {
    settlementId: `settlement-demo-${date}`,
    status: "closed",
    closureType,
    closedAt,
    closedBy:
      closureType === "automatic"
        ? null
        : {
            userId: DEMO_ADMIN_USER.id,
            userName: DEMO_ADMIN_USER.name,
          },
    admin: calculation.admin,
    dailyOperators: calculation.dailyOperators,
    dailyOperatorsTipsCents: calculation.dailyOperatorsTipsCents,
    dailyOperatorsTotalDueCents: calculation.dailyOperatorsTotalDueCents,
    grossServicesCents: calculation.grossServicesCents,
    tipsCents: calculation.tipsCents,
    unidentifiedServicesCents: calculation.unidentifiedServicesCents,
    unidentifiedServiceCount: calculation.unidentifiedServiceCount,
    packSalesCents: calculation.packSalesCents,
    productSalesCents: calculation.productSalesCents,
    packCommissionDeductionCents: calculation.packCommissionDeductionCents,
    loyaltyCommissionDeductionCents: calculation.loyaltyCommissionDeductionCents,
  };
}

function getDemoEarliestActivityDate(state: DemoState): string | null {
  let earliest: string | null = null;
  const consider = (candidate: string) => {
    if (!earliest || candidate < earliest) {
      earliest = candidate;
    }
  };

  for (const record of state.serviceRecords) {
    if (!record.canceledAt) {
      consider(toSaoPauloIsoDate(record.occurredAt));
    }
  }
  for (const pack of state.packs) {
    if (pack.status !== "cancelled" && pack.status !== "canceled") {
      consider(toSaoPauloIsoDate(pack.purchasedAt));
    }
  }
  for (const sale of state.productSales) {
    if (!sale.canceledAt) {
      consider(toSaoPauloIsoDate(sale.occurredAt));
    }
  }
  for (const closedDate of Object.keys(state.closedSettlements)) {
    consider(closedDate);
  }

  return earliest;
}

function autoCloseDemoPastDays(
  state: DemoState,
  startDate: string,
  endDateInclusive: string,
): boolean {
  const today = state.seedDate || getToday();
  const earliest = getDemoEarliestActivityDate(state);
  if (!earliest) return false;

  const effectiveStart = startDate > earliest ? startDate : earliest;
  const yesterday = addDaysToIsoDate(today, -1);
  const effectiveEnd =
    endDateInclusive < yesterday ? endDateInclusive : yesterday;
  if (effectiveEnd < effectiveStart) return false;

  let changed = false;
  let current = effectiveStart;
  while (current <= effectiveEnd) {
    if (!state.closedSettlements[current]) {
      const closedAt = new Date(
        `${addDaysToIsoDate(current, 1)}T00:05:00-03:00`,
      ).toISOString();
      state.closedSettlements[current] = buildClosedSnapshotForDate(
        state,
        current,
        closedAt,
        "automatic",
      );
      changed = true;
    }
    current = addDaysToIsoDate(current, 1);
  }

  return changed;
}

function seedHistoricalClosedSettlements(state: DemoState): void {
  const today = state.seedDate;
  const datesWithRecords = new Set<string>();

  for (const record of state.serviceRecords) {
    if (record.canceledAt) continue;
    const recordDate = toSaoPauloIsoDate(record.occurredAt);
    if (recordDate < today) {
      datesWithRecords.add(recordDate);
    }
  }

  for (const pack of state.packs) {
    if (pack.status === "cancelled" || pack.status === "canceled") continue;
    const packDate = toSaoPauloIsoDate(pack.purchasedAt);
    if (packDate < today) {
      datesWithRecords.add(packDate);
    }
  }

  for (const sale of state.productSales) {
    if (sale.canceledAt) continue;
    const saleDate = toSaoPauloIsoDate(sale.occurredAt);
    if (saleDate < today) {
      datesWithRecords.add(saleDate);
    }
  }

  const sortedActiveDates = Array.from(datesWithRecords).sort((a, b) =>
    a.localeCompare(b),
  );
  // Leave the 2 most recent active past days for automatic closure to showcase both modes
  const autoExampleDates = new Set(sortedActiveDates.slice(-2));

  for (const date of sortedActiveDates) {
    if (!state.closedSettlements[date] && !autoExampleDates.has(date)) {
      const closedAt = new Date(`${date}T20:15:00-03:00`).toISOString();
      state.closedSettlements[date] = buildClosedSnapshotForDate(
        state,
        date,
        closedAt,
        "manual",
      );
    }
  }

  // Auto-close all remaining past days (including empty Sundays and forgotten days)
  const earliest = getDemoEarliestActivityDate(state);
  if (earliest) {
    autoCloseDemoPastDays(state, earliest, addDaysToIsoDate(today, -1));
  }
}

function createInitializedSeed(role: UserRole = "admin"): DemoState {
  const state = createDemoSeedState(role);
  seedHistoricalClosedSettlements(state);
  return state;
}

function loadState(): DemoState {
  if (typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isValidDemoState(parsed)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh in-memory seed if sessionStorage is unavailable
    }
  }

  const seeded = createInitializedSeed("admin");
  saveState(seeded);
  return seeded;
}

function saveState(state: DemoState): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

let memoryState: DemoState | null = null;

function getState(): DemoState {
  if (!memoryState) {
    memoryState = loadState();
  }
  return memoryState;
}

function commitState(state: DemoState): void {
  memoryState = state;
  saveState(state);
}

export function getDemoUserAccount(role: UserRole): DemoUserAccount {
  return role === "admin" ? DEMO_ADMIN_USER : DEMO_OPERATOR_PRIMARY;
}

export function getDemoActiveRole(): UserRole {
  return getState().activeRole;
}

export function setDemoActiveRole(role: UserRole): void {
  const state = getState();
  if (state.activeRole === role) return;
  state.activeRole = role;
  commitState(state);
  invalidateReportQueries();
}

export function resetDemoStore(preserveRole = true): void {
  const currentRole = preserveRole ? getState().activeRole : "admin";
  const next = createInitializedSeed(currentRole);
  commitState(next);
  for (const client of next.clients) {
    invalidateClientQueries(client.id);
  }
  invalidateReportQueries();
}

function getActiveAuthor(state: DemoState) {
  const account = getDemoUserAccount(state.activeRole);
  return {
    id: account.id,
    name: account.name,
    role: account.role,
  };
}

function isPackCanceled(pack: DemoPersistedPack): boolean {
  return pack.status === "cancelled" || pack.status === "canceled";
}

function isStandaloneRecord(record: DemoPersistedServiceRecord): boolean {
  return !record.clientPackId && !record.isLoyaltyReward;
}

function computeClientActivePack(
  state: DemoState,
  clientId: string,
): ClientActivePackSummary | null {
  const clientPacks = state.packs
    .filter((pack) => pack.clientId === clientId && !isPackCanceled(pack))
    .sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));

  const active = clientPacks.find(
    (pack) => pack.status === "active" && pack.remainingCuts > 0,
  );
  if (active) {
    return toPackSummary(active);
  }

  const latest = clientPacks[0];
  return latest ? toPackSummary(latest) : null;
}

function calculateDailySettlement(state: DemoState, date: string) {
  const activeRecords = state.serviceRecords.filter(
    (record) =>
      !record.canceledAt && toSaoPauloIsoDate(record.occurredAt) === date,
  );

  const activePacksSoldOnDate = state.packs.filter(
    (pack) =>
      !isPackCanceled(pack) && toSaoPauloIsoDate(pack.purchasedAt) === date,
  );

  const packSalesCents = activePacksSoldOnDate.reduce(
    (sum, pack) => sum + pack.priceCents,
    0,
  );

  const activeProductSalesOnDate = state.productSales.filter(
    (sale) => !sale.canceledAt && toSaoPauloIsoDate(sale.occurredAt) === date,
  );
  const productSalesCents = activeProductSalesOnDate.reduce(
    (sum, sale) => sum + sale.totalCents,
    0,
  );

  let adminOwnServicesCents = 0;
  let adminTipsCents = 0;
  let dailyOperatorsShareCents = 0;
  let dailyOperatorsTipsCents = 0;
  let dailyOperatorsTotalDueCents = 0;
  let grossServicesCents = 0;
  let tipsCents = 0;
  let unidentifiedServicesCents = 0;
  let unidentifiedServiceCount = 0;
  let packCommissionDeductionCents = 0;
  let loyaltyCommissionDeductionCents = 0;

  const operatorsMap = new Map<string, SettlementOperator>();
  const knownOperators: DemoUserAccount[] = [
    DEMO_OPERATOR_PRIMARY,
    DEMO_OPERATOR_SECONDARY,
  ];

  function ensureOperator(userId: string, userName: string): SettlementOperator {
    let entry = operatorsMap.get(userId);
    if (!entry) {
      entry = {
        userId,
        userName,
        grossServicesCents: 0,
        tipsCents: 0,
        operatorShareCents: 0,
        adminShareCents: 0,
        serviceCount: 0,
        packCutsCount: 0,
        packCommissionCents: 0,
        loyaltyCutsCount: 0,
        loyaltyCommissionCents: 0,
      };
      operatorsMap.set(userId, entry);
    }
    return entry;
  }

  for (const record of activeRecords) {
    const tip = record.tipCents ?? 0;
    const isPackCut = Boolean(record.clientPackId);
    const isLoyalty = Boolean(record.isLoyaltyReward);
    const isStandalone = !isPackCut && !isLoyalty;
    const standaloneServiceValue = isStandalone ? record.priceCents : 0;

    grossServicesCents += standaloneServiceValue;
    tipsCents += tip;

    const author = record.createdBy;
    if (!author) {
      unidentifiedServicesCents += standaloneServiceValue;
      unidentifiedServiceCount += 1;
      continue;
    }

    if (author.role === "admin") {
      adminOwnServicesCents += standaloneServiceValue;
      adminTipsCents += tip;
      continue;
    }

    const op = ensureOperator(author.id, author.name);
    op.serviceCount += 1;
    op.grossServicesCents += standaloneServiceValue;
    op.tipsCents += tip;
    op.operatorShareCents += record.operatorShareCents;

    dailyOperatorsTipsCents += tip;
    dailyOperatorsTotalDueCents += record.operatorShareCents;

    if (isStandalone) {
      const adminHalf = record.adminShareCents;
      op.adminShareCents += adminHalf;
      dailyOperatorsShareCents += adminHalf;
    } else if (isPackCut) {
      const commission = Math.max(0, record.operatorShareCents - tip);
      op.packCutsCount = (op.packCutsCount ?? 0) + 1;
      op.packCommissionCents = (op.packCommissionCents ?? 0) + commission;
      packCommissionDeductionCents += commission;
    } else if (isLoyalty) {
      const commission = Math.max(0, record.operatorShareCents - tip);
      op.loyaltyCutsCount = (op.loyaltyCutsCount ?? 0) + 1;
      op.loyaltyCommissionCents = (op.loyaltyCommissionCents ?? 0) + commission;
      loyaltyCommissionDeductionCents += commission;
    }
  }

  const adminTotalDueCents =
    adminOwnServicesCents +
    adminTipsCents +
    dailyOperatorsShareCents +
    packSalesCents +
    productSalesCents -
    packCommissionDeductionCents -
    loyaltyCommissionDeductionCents;

  const dailyOperators = Array.from(operatorsMap.values()).sort((a, b) => {
    const idxA = knownOperators.findIndex((item) => item.id === a.userId);
    const idxB = knownOperators.findIndex((item) => item.id === b.userId);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    return a.userName.localeCompare(b.userName, "pt-BR");
  });

  return {
    admin: {
      ownServicesCents: adminOwnServicesCents,
      tipsCents: adminTipsCents,
      dailyOperatorsShareCents,
      productSalesCents,
      totalDueCents: adminTotalDueCents,
    },
    dailyOperators,
    grossServicesCents,
    tipsCents,
    dailyOperatorsTipsCents,
    dailyOperatorsTotalDueCents,
    adminTotalDueCents,
    unidentifiedServicesCents,
    unidentifiedServiceCount,
    packSalesCents,
    packSalesCount: activePacksSoldOnDate.length,
    productSalesCents,
    packCommissionDeductionCents,
    loyaltyCommissionDeductionCents,
  };
}

function buildOperatorDailyShare(
  records: DemoPersistedServiceRecord[],
  operator: DemoUserAccount,
): OperatorDailyShare {
  let serviceCount = 0;
  let grossServicesCents = 0;
  let tipsCents = 0;
  let operatorShareCents = 0;
  let adminShareCents = 0;
  let packCutsCount = 0;
  let packCutsReferenceCents = 0;
  let packCommissionCents = 0;
  let loyaltyCutsCount = 0;
  let loyaltyCutsReferenceCents = 0;
  let loyaltyCommissionCents = 0;

  for (const record of records) {
    if (record.createdBy?.id !== operator.id) continue;
    serviceCount += 1;
    const tip = record.tipCents ?? 0;
    tipsCents += tip;
    operatorShareCents += record.operatorShareCents;

    if (record.clientPackId) {
      packCutsCount += 1;
      packCutsReferenceCents += record.priceCents;
      packCommissionCents += Math.max(0, record.operatorShareCents - tip);
      adminShareCents += record.adminShareCents;
    } else if (record.isLoyaltyReward) {
      loyaltyCutsCount += 1;
      loyaltyCutsReferenceCents += record.priceCents;
      loyaltyCommissionCents += Math.max(0, record.operatorShareCents - tip);
      adminShareCents += record.adminShareCents;
    } else {
      grossServicesCents += record.priceCents;
      adminShareCents += record.adminShareCents;
    }
  }

  return {
    userId: operator.id,
    userName: operator.name,
    serviceCount,
    grossServicesCents,
    tipsCents,
    grossRevenueCents: grossServicesCents + tipsCents,
    operatorShareCents,
    adminShareCents,
    sharePercentage: 50,
    packCutsCount,
    packCutsReferenceCents,
    packCommissionCents,
    loyaltyCutsCount,
    loyaltyCutsReferenceCents,
    loyaltyCommissionCents,
  };
}

function summarizeServicesAndPayments(
  records: DemoPersistedServiceRecord[],
  productSales: DemoPersistedProductSale[] = [],
): {
  services: ServiceSummary[];
  paymentMethods: PaymentSummary[];
} {
  const serviceMap = new Map<string, ServiceSummary>();
  const paymentMap = new Map<PaymentMethod, PaymentSummary>();

  function getOrCreatePayment(method: PaymentMethod): PaymentSummary {
    let entry = paymentMap.get(method);
    if (!entry) {
      entry = {
        paymentMethod: method,
        quantity: 0,
        servicesCents: 0,
        productsCents: 0,
        tipsCents: 0,
        totalCents: 0,
      };
      paymentMap.set(method, entry);
    }
    return entry;
  }

  for (const record of records) {
    const isStandalone = isStandaloneRecord(record);
    const serviceAmount = isStandalone ? record.priceCents : 0;
    const existingService = serviceMap.get(record.serviceTypeId);
    if (existingService) {
      existingService.quantity += 1;
      existingService.totalCents += serviceAmount;
    } else {
      serviceMap.set(record.serviceTypeId, {
        serviceTypeId: record.serviceTypeId,
        serviceName: record.serviceName,
        quantity: 1,
        totalCents: serviceAmount,
      });
    }

    const tip = record.tipCents ?? 0;
    if (isStandalone) {
      const servicePayment = getOrCreatePayment(record.paymentMethod);
      servicePayment.quantity += 1;
      servicePayment.servicesCents += record.priceCents;
      servicePayment.totalCents += record.priceCents;
    }

    if (tip > 0) {
      const tipMethod = record.tipPaymentMethod ?? record.paymentMethod;
      const tipPayment = getOrCreatePayment(tipMethod);
      if (!isStandalone) {
        tipPayment.quantity += 1;
      }
      tipPayment.tipsCents += tip;
      tipPayment.totalCents += tip;
    }
  }

  for (const sale of productSales) {
    const payment = getOrCreatePayment(sale.paymentMethod);
    payment.quantity += 1;
    payment.productsCents = (payment.productsCents ?? 0) + sale.totalCents;
    payment.totalCents += sale.totalCents;
  }

  return {
    services: Array.from(serviceMap.values()),
    paymentMethods: Array.from(paymentMap.values()),
  };
}

function summarizeProductSales(sales: DemoPersistedProductSale[]): {
  grossProductsCents: number;
  productSalesCount: number;
  productUnitsCount: number;
  products: ProductReportItem[];
  productsByCategory: ProductCategoryReportItem[];
} {
  let grossProductsCents = 0;
  let productUnitsCount = 0;
  const byProduct = new Map<string, ProductReportItem>();
  const byCategory = new Map<ProductCategory, ProductCategoryReportItem>();

  for (const sale of sales) {
    grossProductsCents += sale.totalCents;
    productUnitsCount += sale.quantity;

    const existingProduct = byProduct.get(sale.productId);
    if (existingProduct) {
      existingProduct.saleCount += 1;
      existingProduct.unitsCount += sale.quantity;
      existingProduct.totalCents += sale.totalCents;
    } else {
      byProduct.set(sale.productId, {
        productId: sale.productId,
        productName: sale.productName,
        category: sale.productCategory,
        saleCount: 1,
        unitsCount: sale.quantity,
        totalCents: sale.totalCents,
      });
    }

    const existingCategory = byCategory.get(sale.productCategory);
    if (existingCategory) {
      existingCategory.saleCount += 1;
      existingCategory.unitsCount += sale.quantity;
      existingCategory.totalCents += sale.totalCents;
    } else {
      byCategory.set(sale.productCategory, {
        category: sale.productCategory,
        saleCount: 1,
        unitsCount: sale.quantity,
        totalCents: sale.totalCents,
      });
    }
  }

  return {
    grossProductsCents,
    productSalesCount: sales.length,
    productUnitsCount,
    products: Array.from(byProduct.values()).sort(
      (a, b) => b.totalCents - a.totalCents,
    ),
    productsByCategory: Array.from(byCategory.values()).sort(
      (a, b) => b.totalCents - a.totalCents,
    ),
  };
}

function buildDailyUsersSummary(
  records: DemoPersistedServiceRecord[],
): DailyUserReportSummary[] {
  const userMap = new Map<
    string,
    {
      user: DailyUserReportSummary;
      services: Map<string, DailyUserServiceSummary>;
    }
  >();

  for (const record of records) {
    const key = record.createdBy?.id ?? "unknown-author";
    let group = userMap.get(key);
    if (!group) {
      group = {
        user: {
          userId: record.createdBy?.id ?? null,
          userName: record.createdBy?.name ?? "Não identificado",
          role: record.createdBy?.role ?? null,
          serviceCount: 0,
          grossServicesCents: 0,
          tipsCents: 0,
          grossRevenueCents: 0,
          operatorShareCents: 0,
          adminShareCents: 0,
          packCutsCount: 0,
          packCutsReferenceCents: 0,
          packCommissionCents: 0,
          loyaltyCutsCount: 0,
          loyaltyCutsReferenceCents: 0,
          loyaltyCommissionCents: 0,
          services: [],
        },
        services: new Map(),
      };
      userMap.set(key, group);
    }

    const tip = record.tipCents ?? 0;
    const isStandalone = isStandaloneRecord(record);
    const serviceAmount = isStandalone ? record.priceCents : 0;

    group.user.serviceCount += 1;
    group.user.grossServicesCents += serviceAmount;
    group.user.tipsCents += tip;
    group.user.grossRevenueCents += serviceAmount + tip;
    group.user.operatorShareCents += record.operatorShareCents;
    group.user.adminShareCents += record.adminShareCents;

    if (record.clientPackId) {
      group.user.packCutsCount = (group.user.packCutsCount ?? 0) + 1;
      group.user.packCutsReferenceCents =
        (group.user.packCutsReferenceCents ?? 0) + record.priceCents;
      group.user.packCommissionCents =
        (group.user.packCommissionCents ?? 0) +
        Math.max(0, record.operatorShareCents - tip);
    } else if (record.isLoyaltyReward) {
      group.user.loyaltyCutsCount = (group.user.loyaltyCutsCount ?? 0) + 1;
      group.user.loyaltyCutsReferenceCents =
        (group.user.loyaltyCutsReferenceCents ?? 0) + record.priceCents;
      group.user.loyaltyCommissionCents =
        (group.user.loyaltyCommissionCents ?? 0) +
        Math.max(0, record.operatorShareCents - tip);
    }

    const svcEntry = group.services.get(record.serviceTypeId);
    if (svcEntry) {
      svcEntry.quantity += 1;
      svcEntry.totalCents += serviceAmount;
      svcEntry.operatorShareCents += record.operatorShareCents;
      svcEntry.adminShareCents += record.adminShareCents;
    } else {
      group.services.set(record.serviceTypeId, {
        serviceTypeId: record.serviceTypeId,
        serviceName: record.serviceName,
        quantity: 1,
        totalCents: serviceAmount,
        operatorShareCents: record.operatorShareCents,
        adminShareCents: record.adminShareCents,
      });
    }
  }

  return Array.from(userMap.values()).map(({ user, services }) => ({
    ...user,
    services: Array.from(services.values()),
  }));
}

function getDailyReportData(state: DemoState, date: string): DailyReport {
  const allDateRecords = state.serviceRecords.filter(
    (record) =>
      !record.canceledAt && toSaoPauloIsoDate(record.occurredAt) === date,
  );

  const allDateProductSales = state.productSales.filter(
    (sale) => !sale.canceledAt && toSaoPauloIsoDate(sale.occurredAt) === date,
  );

  const isOperator = state.activeRole === "daily_operator";
  const activeOperator = getDemoUserAccount(state.activeRole);
  const scopedRecords = isOperator
    ? allDateRecords.filter(
        (record) => record.createdBy?.id === activeOperator.id,
      )
    : allDateRecords;
  const scopedProductSales = isOperator ? [] : allDateProductSales;

  const { services, paymentMethods } = summarizeServicesAndPayments(
    scopedRecords,
    scopedProductSales,
  );
  const productSummary = summarizeProductSales(scopedProductSales);
  const calculation = calculateDailySettlement(state, date);
  const closed = state.closedSettlements[date] ?? null;

  let settlement: DailyReportSettlement | null = null;
  if (!isOperator) {
    const hasDifference = closed
      ? closed.admin.totalDueCents !== calculation.adminTotalDueCents ||
        closed.dailyOperatorsTotalDueCents !==
          calculation.dailyOperatorsTotalDueCents
      : false;

    settlement = {
      calculationStatus: "calculated",
      persistenceStatus: closed ? "closed" : "not_closed",
      admin: calculation.admin,
      dailyOperators: calculation.dailyOperators,
      grossServicesCents: calculation.grossServicesCents,
      tipsCents: calculation.tipsCents,
      dailyOperatorsTipsCents: calculation.dailyOperatorsTipsCents,
      dailyOperatorsTotalDueCents: calculation.dailyOperatorsTotalDueCents,
      adminTotalDueCents: calculation.adminTotalDueCents,
      unidentifiedServicesCents: calculation.unidentifiedServicesCents,
      unidentifiedServiceCount: calculation.unidentifiedServiceCount,
      packSalesCents: calculation.packSalesCents,
      productSalesCents: calculation.productSalesCents,
      packCommissionDeductionCents: calculation.packCommissionDeductionCents,
      loyaltyCommissionDeductionCents:
        calculation.loyaltyCommissionDeductionCents,
      closedSettlement: closed,
      hasDifferenceFromCurrentCalculation: hasDifference,
      differences: hasDifference && closed
        ? {
            adminTotalDueCents:
              calculation.adminTotalDueCents - closed.admin.totalDueCents,
            dailyOperatorsTotalDueCents:
              calculation.dailyOperatorsTotalDueCents -
              closed.dailyOperatorsTotalDueCents,
          }
        : null,
    };
  }

  const scopedStandaloneCents = scopedRecords.reduce(
    (sum, record) =>
      sum + (isStandaloneRecord(record) ? record.priceCents : 0),
    0,
  );
  const scopedTipsCents = scopedRecords.reduce(
    (sum, record) => sum + (record.tipCents ?? 0),
    0,
  );
  const packCutsCount = scopedRecords.filter((r) => Boolean(r.clientPackId)).length;
  const loyaltyCutsCount = scopedRecords.filter((r) =>
    Boolean(r.isLoyaltyReward),
  ).length;
  const packSalesCents = isOperator ? 0 : calculation.packSalesCents;
  const packSalesCount = isOperator ? 0 : calculation.packSalesCount;

  return {
    date,
    services,
    paymentMethods,
    serviceCount: scopedRecords.length,
    grossServicesCents: scopedStandaloneCents,
    grossProductsCents: productSummary.grossProductsCents,
    productSalesCount: productSummary.productSalesCount,
    productUnitsCount: productSummary.productUnitsCount,
    products: productSummary.products,
    productsByCategory: productSummary.productsByCategory,
    tipsCents: scopedTipsCents,
    grossRevenueCents:
      scopedStandaloneCents +
      packSalesCents +
      productSummary.grossProductsCents +
      scopedTipsCents,
    packSalesCents,
    packSalesCount,
    packCutsCount,
    loyaltyCutsCount,
    operatorShare: isOperator
      ? buildOperatorDailyShare(scopedRecords, activeOperator)
      : null,
    users: isOperator ? [] : buildDailyUsersSummary(scopedRecords),
    settlement,
  };
}

function getLastDayOfMonth(year: number, month: number): string {
  const value = new Date(Date.UTC(year, month, 0));
  return value.toISOString().slice(0, 10);
}

function getPeriodBounds(
  period: Period,
  date: string,
): { startDate: string; inclusiveEndDate: string; reportEndDate: string } {
  if (period === "week") {
    const [year, month, day] = date.split("-").map(Number);
    const utc = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = utc.getUTCDay();
    const daysFromMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    utc.setUTCDate(utc.getUTCDate() - daysFromMonday);
    const startDate = utc.toISOString().slice(0, 10);
    return {
      startDate,
      inclusiveEndDate: addDaysToIsoDate(startDate, 6),
      // PeriodicManagement subtracts 1 day when period === "week"
      reportEndDate: addDaysToIsoDate(startDate, 7),
    };
  }

  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));

  if (period === "month") {
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    const endDate = getLastDayOfMonth(year, month);
    return { startDate, inclusiveEndDate: endDate, reportEndDate: endDate };
  }

  if (period === "quarter") {
    const startMonth = Math.floor((month - 1) / 3) * 3 + 1;
    const endMonth = startMonth + 2;
    const startDate = `${year}-${String(startMonth).padStart(2, "0")}-01`;
    const endDate = getLastDayOfMonth(year, endMonth);
    return { startDate, inclusiveEndDate: endDate, reportEndDate: endDate };
  }

  if (period === "semester") {
    const startMonth = month <= 6 ? 1 : 7;
    const endMonth = month <= 6 ? 6 : 12;
    const startDate = `${year}-${String(startMonth).padStart(2, "0")}-01`;
    const endDate = getLastDayOfMonth(year, endMonth);
    return { startDate, inclusiveEndDate: endDate, reportEndDate: endDate };
  }

  return {
    startDate: `${year}-01-01`,
    inclusiveEndDate: `${year}-12-31`,
    reportEndDate: `${year}-12-31`,
  };
}

function getPeriodicReportData(
  state: DemoState,
  period: Period,
  date: string,
  untilDate?: string,
): PeriodicReport {
  const natural = getPeriodBounds(period, date);
  const startDate = natural.startDate;
  const clampedUntil =
    untilDate && untilDate >= startDate && untilDate < natural.inclusiveEndDate
      ? untilDate
      : natural.inclusiveEndDate;
  const inclusiveEndDate = clampedUntil;
  const reportEndDate =
    period === "week" ? addDaysToIsoDate(clampedUntil, 1) : clampedUntil;

  const periodRecords = state.serviceRecords.filter((record) => {
    if (record.canceledAt) return false;
    const d = toSaoPauloIsoDate(record.occurredAt);
    return d >= startDate && d <= inclusiveEndDate;
  });

  const periodPacks = state.packs.filter((pack) => {
    if (isPackCanceled(pack)) return false;
    const d = toSaoPauloIsoDate(pack.purchasedAt);
    return d >= startDate && d <= inclusiveEndDate;
  });

  const periodExpenses = state.expenses.filter(
    (expense) =>
      expense.dueDate >= startDate && expense.dueDate <= inclusiveEndDate,
  );

  const periodProductSales = state.productSales.filter((sale) => {
    if (sale.canceledAt) return false;
    const d = toSaoPauloIsoDate(sale.occurredAt);
    return d >= startDate && d <= inclusiveEndDate;
  });

  const productSummary = summarizeProductSales(periodProductSales);

  const packSalesCents = periodPacks.reduce(
    (sum, pack) => sum + pack.priceCents,
    0,
  );
  const grossServicesCents = periodRecords.reduce(
    (sum, record) =>
      sum + (isStandaloneRecord(record) ? record.priceCents : 0),
    0,
  );
  const tipsCents = periodRecords.reduce(
    (sum, record) => sum + (record.tipCents ?? 0),
    0,
  );
  const grossRevenueCents =
    grossServicesCents +
    packSalesCents +
    productSummary.grossProductsCents +
    tipsCents;

  const expensesCents = periodExpenses.reduce(
    (sum, expense) => sum + expense.amountCents,
    0,
  );

  const expensePaymentMap = new Map<
    Expense["paymentMethod"],
    ExpensePaymentSummary
  >();
  for (const expense of periodExpenses) {
    const existing = expensePaymentMap.get(expense.paymentMethod);
    if (existing) {
      existing.quantity += 1;
      existing.totalCents += expense.amountCents;
    } else {
      expensePaymentMap.set(expense.paymentMethod, {
        paymentMethod: expense.paymentMethod,
        quantity: 1,
        totalCents: expense.amountCents,
      });
    }
  }

  const operatorsMap = new Map<string, FlexibleOperatorSummary>();
  let opGrossServicesCents = 0;
  let opTipsCents = 0;
  let opAdminShareCents = 0;
  let opServiceCount = 0;
  let opPackCutsCount = 0;
  let opPackCommissionCents = 0;
  let opLoyaltyCutsCount = 0;
  let opLoyaltyCommissionCents = 0;
  let dailyOperatorsExpenseCents = 0;

  for (const record of periodRecords) {
    const author = record.createdBy;
    if (!author || author.role !== "daily_operator") continue;

    let entry = operatorsMap.get(author.id);
    if (!entry) {
      entry = {
        userId: author.id,
        userName: author.name,
        serviceCount: 0,
        grossServicesCents: 0,
        tipsCents: 0,
        expenseCents: 0,
        adminShareCents: 0,
        packCutsCount: 0,
        packCommissionCents: 0,
        loyaltyCutsCount: 0,
        loyaltyCommissionCents: 0,
      };
      operatorsMap.set(author.id, entry);
    }

    const tip = record.tipCents ?? 0;
    const isStandalone = isStandaloneRecord(record);
    const standaloneAmount = isStandalone ? record.priceCents : 0;

    entry.serviceCount += 1;
    entry.grossServicesCents += standaloneAmount;
    entry.tipsCents += tip;
    entry.expenseCents += record.operatorShareCents;
    dailyOperatorsExpenseCents += record.operatorShareCents;

    opServiceCount += 1;
    opGrossServicesCents += standaloneAmount;
    opTipsCents += tip;

    if (isStandalone) {
      entry.adminShareCents += record.adminShareCents;
      opAdminShareCents += record.adminShareCents;
    } else if (record.clientPackId) {
      const commission = Math.max(0, record.operatorShareCents - tip);
      entry.packCutsCount = (entry.packCutsCount ?? 0) + 1;
      entry.packCommissionCents = (entry.packCommissionCents ?? 0) + commission;
      opPackCutsCount += 1;
      opPackCommissionCents += commission;
    } else if (record.isLoyaltyReward) {
      const commission = Math.max(0, record.operatorShareCents - tip);
      entry.loyaltyCutsCount = (entry.loyaltyCutsCount ?? 0) + 1;
      entry.loyaltyCommissionCents =
        (entry.loyaltyCommissionCents ?? 0) + commission;
      opLoyaltyCutsCount += 1;
      opLoyaltyCommissionCents += commission;
    }
  }

  const totalExpensesCents = expensesCents + dailyOperatorsExpenseCents;
  const netRevenueCents = grossRevenueCents - totalExpensesCents;

  // Build daily settlement breakdown for active/closed days inside period (never future days)
  const demoToday = state.seedDate || getToday();
  const activeDatesSet = new Set<string>();
  for (const record of periodRecords) {
    const d = toSaoPauloIsoDate(record.occurredAt);
    if (d <= demoToday) activeDatesSet.add(d);
  }
  for (const pack of periodPacks) {
    const d = toSaoPauloIsoDate(pack.purchasedAt);
    if (d <= demoToday) activeDatesSet.add(d);
  }
  for (const sale of periodProductSales) {
    const d = toSaoPauloIsoDate(sale.occurredAt);
    if (d <= demoToday) activeDatesSet.add(d);
  }
  for (const closedDate of Object.keys(state.closedSettlements)) {
    if (
      closedDate >= startDate &&
      closedDate <= inclusiveEndDate &&
      closedDate <= demoToday
    ) {
      activeDatesSet.add(closedDate);
    }
  }

  const sortedDates = Array.from(activeDatesSet).sort((a, b) =>
    b.localeCompare(a),
  );
  const days: SettlementDaySummary[] = [];
  const settlementOperatorsMap = new Map<string, SettlementOperator>();
  let closedDaysCount = 0;
  let openDaysCount = 0;
  let adminOwnServicesCents = 0;
  let adminTipsCents = 0;
  let dailyOperatorsGrossServicesCents = 0;
  let dailyOperatorsTipsCents = 0;
  let dailyOperatorsShareCents = 0;
  let adminDailyOperatorsShareCents = 0;
  let adminTotalDueCents = 0;
  let dailyOperatorsTotalDueCents = 0;
  let unidentifiedServicesCents = 0;
  let unidentifiedServiceCount = 0;
  let settlementPackSalesCents = 0;
  let settlementProductSalesCents = 0;
  let packCommissionDeductionCents = 0;
  let loyaltyCommissionDeductionCents = 0;

  for (const day of sortedDates) {
    const closed = state.closedSettlements[day];
    const calc = closed ? null : calculateDailySettlement(state, day);

    if (closed) {
      closedDaysCount += 1;
      days.push({
        date: day,
        status: "closed",
        closureType: closed.closureType ?? "manual",
        adminTotalDueCents: closed.admin.totalDueCents,
        dailyOperatorsTotalDueCents: closed.dailyOperatorsTotalDueCents,
      });
      adminOwnServicesCents += closed.admin.ownServicesCents;
      adminTipsCents += closed.admin.tipsCents;
      adminDailyOperatorsShareCents += closed.admin.dailyOperatorsShareCents;
      adminTotalDueCents += closed.admin.totalDueCents;
      dailyOperatorsTipsCents += closed.dailyOperatorsTipsCents ?? 0;
      dailyOperatorsTotalDueCents += closed.dailyOperatorsTotalDueCents;
      unidentifiedServicesCents += closed.unidentifiedServicesCents;
      unidentifiedServiceCount += closed.unidentifiedServiceCount;
      settlementPackSalesCents += closed.packSalesCents ?? 0;
      settlementProductSalesCents +=
        closed.productSalesCents ?? closed.admin.productSalesCents ?? 0;
      packCommissionDeductionCents += closed.packCommissionDeductionCents ?? 0;
      loyaltyCommissionDeductionCents +=
        closed.loyaltyCommissionDeductionCents ?? 0;

      for (const op of closed.dailyOperators) {
        dailyOperatorsGrossServicesCents += op.grossServicesCents;
        dailyOperatorsShareCents += op.operatorShareCents;
        const acc = settlementOperatorsMap.get(op.userId);
        if (acc) {
          acc.grossServicesCents += op.grossServicesCents;
          acc.tipsCents += op.tipsCents;
          acc.operatorShareCents += op.operatorShareCents;
          acc.adminShareCents += op.adminShareCents;
          acc.serviceCount += op.serviceCount;
          acc.packCutsCount = (acc.packCutsCount ?? 0) + (op.packCutsCount ?? 0);
          acc.packCommissionCents =
            (acc.packCommissionCents ?? 0) + (op.packCommissionCents ?? 0);
          acc.loyaltyCutsCount =
            (acc.loyaltyCutsCount ?? 0) + (op.loyaltyCutsCount ?? 0);
          acc.loyaltyCommissionCents =
            (acc.loyaltyCommissionCents ?? 0) + (op.loyaltyCommissionCents ?? 0);
        } else {
          settlementOperatorsMap.set(op.userId, { ...op });
        }
      }
    } else if (calc) {
      openDaysCount += 1;
      days.push({
        date: day,
        status: "open",
        closureType: null,
        adminTotalDueCents: calc.adminTotalDueCents,
        dailyOperatorsTotalDueCents: calc.dailyOperatorsTotalDueCents,
      });
      adminOwnServicesCents += calc.admin.ownServicesCents;
      adminTipsCents += calc.admin.tipsCents;
      adminDailyOperatorsShareCents += calc.admin.dailyOperatorsShareCents;
      adminTotalDueCents += calc.adminTotalDueCents;
      dailyOperatorsTipsCents += calc.dailyOperatorsTipsCents;
      dailyOperatorsTotalDueCents += calc.dailyOperatorsTotalDueCents;
      unidentifiedServicesCents += calc.unidentifiedServicesCents;
      unidentifiedServiceCount += calc.unidentifiedServiceCount;
      settlementPackSalesCents += calc.packSalesCents;
      settlementProductSalesCents += calc.productSalesCents;
      packCommissionDeductionCents += calc.packCommissionDeductionCents;
      loyaltyCommissionDeductionCents += calc.loyaltyCommissionDeductionCents;

      for (const op of calc.dailyOperators) {
        dailyOperatorsGrossServicesCents += op.grossServicesCents;
        dailyOperatorsShareCents += op.operatorShareCents;
        const acc = settlementOperatorsMap.get(op.userId);
        if (acc) {
          acc.grossServicesCents += op.grossServicesCents;
          acc.tipsCents += op.tipsCents;
          acc.operatorShareCents += op.operatorShareCents;
          acc.adminShareCents += op.adminShareCents;
          acc.serviceCount += op.serviceCount;
          acc.packCutsCount = (acc.packCutsCount ?? 0) + (op.packCutsCount ?? 0);
          acc.packCommissionCents =
            (acc.packCommissionCents ?? 0) + (op.packCommissionCents ?? 0);
          acc.loyaltyCutsCount =
            (acc.loyaltyCutsCount ?? 0) + (op.loyaltyCutsCount ?? 0);
          acc.loyaltyCommissionCents =
            (acc.loyaltyCommissionCents ?? 0) + (op.loyaltyCommissionCents ?? 0);
        } else {
          settlementOperatorsMap.set(op.userId, { ...op });
        }
      }
    }
  }

  const users: UserReportSummary[] = buildDailyUsersSummary(periodRecords);

  return {
    period,
    startDate,
    endDate: reportEndDate,
    serviceCount: periodRecords.length,
    grossServicesCents,
    grossProductsCents: productSummary.grossProductsCents,
    productSalesCount: productSummary.productSalesCount,
    productUnitsCount: productSummary.productUnitsCount,
    products: productSummary.products,
    productsByCategory: productSummary.productsByCategory,
    tipsCents,
    grossRevenueCents,
    packSalesCents,
    packSalesCount: periodPacks.length,
    expenseCount: periodExpenses.length,
    expensesCents,
    dailyOperatorsExpenseCents,
    dailyOperatorsExpense: {
      totalCents: dailyOperatorsExpenseCents,
      grossServicesCents: opGrossServicesCents,
      tipsCents: opTipsCents,
      adminShareCents: opAdminShareCents,
      serviceCount: opServiceCount,
      isFlexible: true,
      packCutsCount: opPackCutsCount,
      packCommissionCents: opPackCommissionCents,
      loyaltyCutsCount: opLoyaltyCutsCount,
      loyaltyCommissionCents: opLoyaltyCommissionCents,
      operators: Array.from(operatorsMap.values()),
    },
    totalExpensesCents,
    netRevenueCents,
    expensesByPaymentMethod: Array.from(expensePaymentMap.values()),
    users,
    settlement: {
      periodStartDate: startDate,
      periodEndDate: inclusiveEndDate,
      calculationMode: "daily_snapshots_and_open_days",
      adminOwnServicesCents,
      adminTipsCents,
      dailyOperatorsGrossServicesCents,
      dailyOperatorsTipsCents,
      dailyOperatorsShareCents,
      adminDailyOperatorsShareCents,
      adminTotalDueCents,
      dailyOperatorsTotalDueCents,
      unidentifiedServicesCents,
      unidentifiedServiceCount,
      packSalesCents: settlementPackSalesCents,
      productSalesCents: settlementProductSalesCents,
      packCommissionDeductionCents,
      loyaltyCommissionDeductionCents,
      dailyOperators: Array.from(settlementOperatorsMap.values()),
      days,
      closedDaysCount,
      openDaysCount,
    },
  };
}

function hydratePackWithConsumptions(
  state: DemoState,
  pack: DemoPersistedPack,
): ClientPackDetail {
  const consumptions: PackConsumption[] = state.serviceRecords
    .filter(
      (record) =>
        record.clientPackId === pack.id && !record.canceledAt,
    )
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
    .map((record) => ({
      id: record.id,
      occurredAt: record.occurredAt,
      priceCents: record.priceCents,
      tipCents: record.tipCents,
      notes: record.notes,
      createdBy: record.createdBy,
    }));

  return {
    ...pack,
    consumptions,
  };
}

export const demoStore = {
  getCurrentUserProfile(): UserProfile {
    const state = getState();
    const account = getDemoUserAccount(state.activeRole);
    return {
      id: account.id,
      authUserId: account.authUserId,
      name: account.name,
      role: account.role,
    };
  },

  listServiceTypes(): ServiceType[] {
    return [...getState().serviceTypes];
  },

  listServiceRecords(date: string): ServiceRecord[] {
    const state = getState();
    const isOperator = state.activeRole === "daily_operator";
    const activeOperatorId = getDemoUserAccount(state.activeRole).id;

    return state.serviceRecords
      .filter((record) => {
        if (record.canceledAt) return false;
        if (toSaoPauloIsoDate(record.occurredAt) !== date) return false;
        if (isOperator && record.createdBy?.id !== activeOperatorId) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  },

  createServiceRecord(input: CreateServiceRecordInput): ServiceRecord {
    const state = getState();
    const nowIso = new Date().toISOString();
    const author = getActiveAuthor(state);
    const isOperator = author.role === "daily_operator";
    const tipCents =
      typeof input.tipCents === "number" && input.tipCents > 0
        ? Math.trunc(input.tipCents)
        : 0;
    const occurredAt = input.occurredAt ?? nowIso;

    if (input.useLoyaltyReward) {
      const client = state.clients.find((item) => item.id === input.clientId);
      if (!client) {
        throw new ApiError("Cliente não encontrado.", 404);
      }
      if (!client.loyalty.freeCutAvailable) {
        throw new ApiError(
          "Este cliente ainda não possui corte gratuito de fidelidade disponível.",
          400,
        );
      }

      const serviceType =
        (input.serviceTypeId
          ? state.serviceTypes.find((s) => s.id === input.serviceTypeId)
          : state.serviceTypes.find(
              (s) =>
                normalizeSearchText(s.name) === "corte masculino",
            )) ?? state.serviceTypes[0];

      if (!serviceType) {
        throw new ApiError("Tipo de serviço não encontrado.", 404);
      }

      const nextLoyalty = {
        currentCuts: 0,
        targetCuts: client.loyalty.targetCuts,
        remainingCuts: client.loyalty.targetCuts,
        freeCutAvailable: false,
        totalRewardsRedeemed: client.loyalty.totalRewardsRedeemed + 1,
      };
      client.loyalty = nextLoyalty;
      client.updatedAt = nowIso;

      const commission = isOperator
        ? Math.round(serviceType.priceCents * 0.5)
        : 0;
      const operatorShareCents = isOperator ? commission + tipCents : 0;
      const adminShareCents = isOperator
        ? serviceType.priceCents - commission
        : tipCents;

      const tipMethod =
        tipCents > 0
          ? (input.tipPaymentMethod ?? input.paymentMethod ?? "pix")
          : null;

      const created: DemoPersistedServiceRecord = {
        id: `rec-demo-${state.nextIds.record++}`,
        serviceTypeId: serviceType.id,
        serviceName: serviceType.name,
        priceCents: serviceType.priceCents,
        tipCents,
        totalCents: tipCents,
        operatorShareCents,
        adminShareCents,
        paymentMethod: tipMethod ?? input.paymentMethod ?? "pix",
        tipPaymentMethod: tipMethod,
        occurredAt,
        notes: input.notes?.trim() || null,
        createdAt: nowIso,
        createdBy: author,
        clientId: client.id,
        clientName: client.name,
        clientPackId: null,
        isLoyaltyReward: true,
        countsForLoyalty: false,
        packSummary: null,
        loyaltySummary: nextLoyalty,
        status: "active",
        canceledAt: null,
        cancelledAt: null,
        cancellationReason: null,
      };

      state.serviceRecords.unshift(created);
      commitState(state);
      return created;
    }

    if (input.useActivePack) {
      const client = state.clients.find((item) => item.id === input.clientId);
      if (!client) {
        throw new ApiError("Cliente não encontrado.", 404);
      }

      const targetPack = input.clientPackId
        ? state.packs.find(
            (pack) =>
              pack.id === input.clientPackId && pack.clientId === client.id,
          )
        : state.packs.find(
            (pack) =>
              pack.clientId === client.id &&
              pack.status === "active" &&
              pack.remainingCuts > 0,
          );

      if (
        !targetPack ||
        targetPack.status !== "active" ||
        targetPack.remainingCuts <= 0
      ) {
        throw new ApiError(
          "Este cliente não possui saldo ativo em pacote mensal.",
          400,
        );
      }

      const corteMasculino =
        state.serviceTypes.find(
          (s) => normalizeSearchText(s.name) === "corte masculino",
        ) ?? state.serviceTypes[0];

      targetPack.usedCuts += 1;
      targetPack.remainingCuts = Math.max(0, targetPack.totalCuts - targetPack.usedCuts);
      if (targetPack.remainingCuts === 0) {
        targetPack.status = "exhausted";
        targetPack.needsRenewal = true;
      }

      const packSummary = toPackSummary(targetPack);
      client.activePack = packSummary;
      client.updatedAt = nowIso;

      const commission = isOperator
        ? Math.round(targetPack.unitCutPriceCents * 0.5)
        : 0;
      const operatorShareCents = isOperator ? commission + tipCents : 0;
      const adminShareCents = isOperator
        ? targetPack.unitCutPriceCents - commission
        : tipCents;
      const tipMethod =
        tipCents > 0 ? (input.tipPaymentMethod ?? "pix") : null;

      const created: DemoPersistedServiceRecord = {
        id: `rec-demo-${state.nextIds.record++}`,
        serviceTypeId: corteMasculino?.id ?? "svc-corte-masculino",
        serviceName: corteMasculino?.name ?? "Corte Masculino",
        priceCents: targetPack.unitCutPriceCents,
        tipCents,
        totalCents: tipCents,
        operatorShareCents,
        adminShareCents,
        paymentMethod: targetPack.paymentMethod ?? "pix",
        tipPaymentMethod: tipMethod,
        occurredAt,
        notes: input.notes?.trim() || null,
        createdAt: nowIso,
        createdBy: author,
        clientId: client.id,
        clientName: client.name,
        clientPackId: targetPack.id,
        isLoyaltyReward: false,
        countsForLoyalty: false,
        packSummary,
        loyaltySummary: client.loyalty,
        status: "active",
        canceledAt: null,
        cancelledAt: null,
        cancellationReason: null,
      };

      state.serviceRecords.unshift(created);
      commitState(state);
      return created;
    }

    const serviceType = state.serviceTypes.find(
      (s) => s.id === input.serviceTypeId,
    );
    if (!serviceType) {
      throw new ApiError("Serviço não encontrado.", 404);
    }

    const client = input.clientId
      ? (state.clients.find((item) => item.id === input.clientId) ?? null)
      : null;

    if (input.clientId && !client) {
      throw new ApiError("Cliente não encontrado.", 404);
    }

    let countsForLoyalty = false;
    if (
      client &&
      isLoyaltyEligibleServiceName(serviceType.name) &&
      !client.loyalty.freeCutAvailable
    ) {
      countsForLoyalty = true;
      const nextCuts = Math.min(
        client.loyalty.targetCuts,
        client.loyalty.currentCuts + 1,
      );
      client.loyalty = {
        ...client.loyalty,
        currentCuts: nextCuts,
        remainingCuts: Math.max(0, client.loyalty.targetCuts - nextCuts),
        freeCutAvailable: nextCuts >= client.loyalty.targetCuts,
      };
      client.updatedAt = nowIso;
    }

    const totalCents = serviceType.priceCents + tipCents;
    const operatorHalf = isOperator
      ? Math.round(serviceType.priceCents * 0.5)
      : 0;
    const operatorShareCents = isOperator ? operatorHalf + tipCents : 0;
    const adminShareCents = isOperator
      ? serviceType.priceCents - operatorHalf
      : totalCents;
    const tipMethod =
      tipCents > 0 ? (input.tipPaymentMethod ?? input.paymentMethod) : null;

    const created: DemoPersistedServiceRecord = {
      id: `rec-demo-${state.nextIds.record++}`,
      serviceTypeId: serviceType.id,
      serviceName: serviceType.name,
      priceCents: serviceType.priceCents,
      tipCents,
      totalCents,
      operatorShareCents,
      adminShareCents,
      paymentMethod: input.paymentMethod,
      tipPaymentMethod: tipMethod,
      occurredAt,
      notes: input.notes?.trim() || null,
      createdAt: nowIso,
      createdBy: author,
      clientId: client?.id ?? null,
      clientName: client?.name ?? null,
      clientPackId: null,
      isLoyaltyReward: false,
      countsForLoyalty,
      packSummary: null,
      loyaltySummary: client?.loyalty ?? null,
      status: "active",
      canceledAt: null,
      cancelledAt: null,
      cancellationReason: null,
    };

    state.serviceRecords.unshift(created);
    commitState(state);
    return created;
  },

  cancelServiceRecord(
    recordId: string,
    reason?: string,
  ): CancelServiceRecordResponse {
    const state = getState();
    const record = state.serviceRecords.find((item) => item.id === recordId);
    if (!record) {
      throw new ApiError("Atendimento não encontrado.", 404);
    }
    if (record.canceledAt) {
      throw new ApiError("Este atendimento já foi cancelado.", 409);
    }

    const nowIso = new Date().toISOString();
    record.canceledAt = nowIso;
    record.cancelledAt = nowIso;
    record.status = "canceled";
    record.cancellationReason = reason?.trim() || null;

    const client = record.clientId
      ? (state.clients.find((item) => item.id === record.clientId) ?? null)
      : null;

    let updatedPackSummary: ClientActivePackSummary | null = null;
    if (record.clientPackId) {
      const pack = state.packs.find((item) => item.id === record.clientPackId);
      if (pack) {
        pack.usedCuts = Math.max(0, pack.usedCuts - 1);
        pack.remainingCuts = Math.min(
          pack.totalCuts,
          pack.totalCuts - pack.usedCuts,
        );
        if (!isPackCanceled(pack) && pack.remainingCuts > 0) {
          pack.status = "active";
          pack.needsRenewal = false;
        }
        updatedPackSummary = toPackSummary(pack);
        if (client && client.activePack?.id === pack.id) {
          client.activePack = updatedPackSummary;
          client.updatedAt = nowIso;
        }
      }
    }

    if (client) {
      if (record.isLoyaltyReward) {
        client.loyalty = {
          ...client.loyalty,
          currentCuts: client.loyalty.targetCuts,
          remainingCuts: 0,
          freeCutAvailable: true,
          totalRewardsRedeemed: Math.max(
            0,
            client.loyalty.totalRewardsRedeemed - 1,
          ),
        };
        client.updatedAt = nowIso;
      } else if (record.countsForLoyalty) {
        const nextCuts = Math.max(0, client.loyalty.currentCuts - 1);
        client.loyalty = {
          ...client.loyalty,
          currentCuts: nextCuts,
          remainingCuts: Math.max(0, client.loyalty.targetCuts - nextCuts),
          freeCutAvailable: nextCuts >= client.loyalty.targetCuts,
        };
        client.updatedAt = nowIso;
      }
    }

    commitState(state);
    return {
      id: record.id,
      clientId: record.clientId ?? null,
      canceledAt: nowIso,
      cancellationReason: record.cancellationReason ?? null,
      packSummary: updatedPackSummary,
      loyaltySummary: client?.loyalty ?? null,
    };
  },

  listClients(params?: {
    q?: string;
    limit?: number;
    offset?: number;
  }): ClientsListResponse {
    const state = getState();
    const query = params?.q ? normalizeSearchText(params.q) : "";
    const queryDigits = params?.q ? params.q.replace(/\D/g, "") : "";
    const hasLetters = /[a-z]/i.test(query);
    const limit = params?.limit ?? 20;
    const offset = params?.offset ?? 0;

    const filtered = query
      ? state.clients.filter((client) => {
          const matchesText =
            normalizeSearchText(client.name).includes(query) ||
            (client.email && normalizeSearchText(client.email).includes(query));
          const matchesDigits =
            !hasLetters &&
            queryDigits.length > 0 &&
            (client.phone.replace(/\D/g, "").includes(queryDigits) ||
              Boolean(client.cpf?.replace(/\D/g, "").includes(queryDigits)));
          return matchesText || matchesDigits;
        })
      : state.clients;

    const items = filtered.slice(offset, offset + limit);
    return {
      items,
      total: filtered.length,
      limit,
      offset,
    };
  },

  createClient(input: CreateClientInput): Client {
    const state = getState();
    const nowIso = new Date().toISOString();
    const author = getActiveAuthor(state);
    const phoneDigits = input.phone.replace(/\D/g, "");
    const cpfDigits = input.cpf ? input.cpf.replace(/\D/g, "") : null;
    const email = input.email?.trim() || null;

    const created: Client = {
      id: `cli-demo-${state.nextIds.client++}`,
      name: input.name.trim(),
      phone: phoneDigits,
      email,
      cpf: cpfDigits || null,
      notes: input.notes?.trim() || null,
      active: true,
      createdBy: author.id,
      createdAt: nowIso,
      updatedAt: nowIso,
      hasPackProfile: Boolean(email && cpfDigits),
      activePack: null,
      loyalty: {
        currentCuts: 0,
        targetCuts: 10,
        remainingCuts: 10,
        freeCutAvailable: false,
        totalRewardsRedeemed: 0,
      },
    };

    state.clients.unshift(created);
    commitState(state);
    return created;
  },

  getClient(id: string): Client {
    const client = getState().clients.find((item) => item.id === id);
    if (!client) {
      throw new ApiError("Cliente não encontrado.", 404);
    }
    return client;
  },

  updateClient(id: string, input: UpdateClientInput): Client {
    const state = getState();
    const client = state.clients.find((item) => item.id === id);
    if (!client) {
      throw new ApiError("Cliente não encontrado.", 404);
    }

    if (input.name !== undefined) client.name = input.name.trim();
    if (input.phone !== undefined) client.phone = input.phone.replace(/\D/g, "");
    if (input.email !== undefined) client.email = input.email?.trim() || null;
    if (input.cpf !== undefined) {
      const digits = input.cpf?.replace(/\D/g, "");
      client.cpf = digits || null;
    }
    if (input.notes !== undefined) client.notes = input.notes?.trim() || null;
    if (input.active !== undefined) client.active = input.active;
    client.hasPackProfile = Boolean(client.email && client.cpf);
    client.updatedAt = new Date().toISOString();

    commitState(state);
    return client;
  },

  listPackPlans(): PackPlan[] {
    return [...getState().packPlans];
  },

  createClientPack(input: CreateClientPackInput): ClientPackDetail {
    const state = getState();
    const client = state.clients.find((item) => item.id === input.clientId);
    if (!client) {
      throw new ApiError("Cliente não encontrado.", 404);
    }

    const plan = state.packPlans.find((item) => item.id === input.packPlanId);
    if (!plan) {
      throw new ApiError("Plano de pacote não encontrado.", 404);
    }

    const nowIso = new Date().toISOString();
    const author = getActiveAuthor(state);

    if (input.email) {
      client.email = input.email.trim();
    }
    if (input.cpf) {
      client.cpf = input.cpf.replace(/\D/g, "");
    }
    client.hasPackProfile = Boolean(client.email && client.cpf);

    const newPack: DemoPersistedPack = {
      id: `pack-demo-${state.nextIds.pack++}`,
      clientId: client.id,
      packPlanId: plan.id,
      planName: plan.name,
      totalCuts: plan.totalCuts,
      usedCuts: 0,
      remainingCuts: plan.totalCuts,
      needsRenewal: false,
      status: "active",
      priceCents: plan.priceCents,
      unitCutPriceCents: plan.unitCutPriceCents,
      paymentMethod: input.paymentMethod,
      notes: input.notes?.trim() || null,
      purchasedAt: nowIso,
      createdBy: author,
    };

    state.packs.unshift(newPack);
    client.activePack = toPackSummary(newPack);
    client.updatedAt = nowIso;
    commitState(state);

    if (input.redeemFirstCut) {
      this.createServiceRecord({
        clientId: client.id,
        useActivePack: true,
        clientPackId: newPack.id,
        ...(typeof input.tipCents === "number" && input.tipCents > 0
          ? {
              tipCents: Math.trunc(input.tipCents),
              tipPaymentMethod: input.tipPaymentMethod ?? input.paymentMethod,
            }
          : {}),
      });
    }

    return hydratePackWithConsumptions(getState(), newPack);
  },

  listClientServiceRecords(
    clientId: string,
    params?: {
      type?: ClientServiceRecordsFilterType;
      includeCanceled?: boolean;
      limit?: number;
      offset?: number;
    },
  ): ClientServiceRecordsResponse {
    const state = getState();
    const client = state.clients.find((item) => item.id === clientId);
    if (!client) {
      throw new ApiError("Cliente não encontrado.", 404);
    }

    const clientRecords = state.serviceRecords
      .filter((record) => record.clientId === clientId)
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

    const activeRecords = clientRecords.filter((record) => !record.canceledAt);
    const summary = {
      totalServicesCount: activeRecords.length,
      standaloneServicesCount: activeRecords.filter(isStandaloneRecord).length,
      packServicesCount: activeRecords.filter((r) => Boolean(r.clientPackId))
        .length,
      loyaltyServicesCount: activeRecords.filter((r) =>
        Boolean(r.isLoyaltyReward),
      ).length,
      lastServiceAt: activeRecords[0]?.occurredAt ?? null,
    };

    const filterType = params?.type ?? "all";
    const includeCanceled = Boolean(params?.includeCanceled);
    const limit = params?.limit ?? 20;
    const offset = params?.offset ?? 0;

    const packMap = new Map(state.packs.map((pack) => [pack.id, pack]));

    const filtered = clientRecords.filter((record) => {
      if (!includeCanceled && record.canceledAt) return false;
      if (filterType === "standalone") return isStandaloneRecord(record);
      if (filterType === "pack") return Boolean(record.clientPackId);
      if (filterType === "loyalty") return Boolean(record.isLoyaltyReward);
      return true;
    });

    const items: ClientServiceRecordItem[] = filtered
      .slice(offset, offset + limit)
      .map((record) => {
        const pack = record.clientPackId
          ? packMap.get(record.clientPackId)
          : undefined;
        return {
          id: record.id,
          serviceTypeId: record.serviceTypeId,
          serviceName: record.serviceName,
          clientId: client.id,
          clientName: client.name,
          clientPackId: record.clientPackId ?? null,
          packPlanName: pack?.planName ?? null,
          isPackCut: Boolean(record.clientPackId),
          isLoyaltyReward: Boolean(record.isLoyaltyReward),
          countsForLoyalty: Boolean(record.countsForLoyalty),
          priceCents: record.priceCents,
          tipCents: record.tipCents,
          totalCents: record.totalCents,
          paymentMethod: record.isLoyaltyReward ? null : record.paymentMethod,
          tipPaymentMethod: record.tipPaymentMethod,
          occurredAt: record.occurredAt,
          notes: record.notes ?? null,
          canceledAt: record.canceledAt ?? null,
          cancellationReason: record.cancellationReason ?? null,
          createdAt: record.createdAt,
          createdBy: record.createdBy,
        };
      });

    return {
      summary,
      items,
      total: filtered.length,
      limit,
      offset,
    };
  },

  listClientPacks(clientId: string): ClientPackDetail[] {
    const state = getState();
    return state.packs
      .filter((pack) => pack.clientId === clientId)
      .sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))
      .map((pack) => hydratePackWithConsumptions(state, pack));
  },

  getClientPack(packId: string): ClientPackDetail {
    const state = getState();
    const pack = state.packs.find((item) => item.id === packId);
    if (!pack) {
      throw new ApiError("Pacote não encontrado.", 404);
    }
    return hydratePackWithConsumptions(state, pack);
  },

  cancelClientPack(packId: string, reason?: string): ClientPackDetail {
    const state = getState();
    const pack = state.packs.find((item) => item.id === packId);
    if (!pack) {
      throw new ApiError("Pacote não encontrado.", 404);
    }
    if (isPackCanceled(pack)) {
      throw new ApiError("Este pacote já está cancelado.", 409);
    }

    pack.status = "cancelled";
    pack.needsRenewal = false;
    if (reason?.trim()) {
      pack.notes = pack.notes
        ? `${pack.notes} · Cancelado: ${reason.trim()}`
        : `Cancelado: ${reason.trim()}`;
    }

    const client = state.clients.find((item) => item.id === pack.clientId);
    if (client) {
      client.activePack = computeClientActivePack(state, client.id);
      client.updatedAt = new Date().toISOString();
    }

    commitState(state);
    return hydratePackWithConsumptions(state, pack);
  },

  listExpenses(params: { date?: string; month?: string }): Expense[] {
    const state = getState();
    if (state.activeRole !== "admin") {
      throw new ApiError("Acesso restrito ao administrador.", 403);
    }

    return state.expenses
      .filter((expense) => {
        if (params.date) return expense.dueDate === params.date;
        if (params.month) return expense.dueDate.startsWith(params.month);
        return true;
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  },

  createExpense(input: CreateExpenseInput): Expense {
    const state = getState();
    if (state.activeRole !== "admin") {
      throw new ApiError("Acesso restrito ao administrador.", 403);
    }

    const created: Expense = {
      id: `exp-demo-${state.nextIds.expense++}`,
      description: input.description.trim(),
      amountCents: Math.trunc(input.amountCents),
      category: input.category?.trim() || null,
      paymentMethod: input.paymentMethod,
      dueDate: input.dueDate,
      notes: input.notes?.trim() || null,
      paidAt: input.paid ? new Date().toISOString() : null,
      createdAt: new Date().toISOString(),
    };

    state.expenses.unshift(created);
    commitState(state);
    return created;
  },

  setExpensePaid(id: string, paid: boolean): Expense {
    const state = getState();
    if (state.activeRole !== "admin") {
      throw new ApiError("Acesso restrito ao administrador.", 403);
    }

    const index = state.expenses.findIndex((item) => item.id === id);
    if (index === -1) {
      throw new ApiError("Despesa não encontrada.", 404);
    }

    const updated: Expense = {
      ...state.expenses[index],
      paidAt: paid ? new Date().toISOString() : null,
    };
    state.expenses[index] = updated;
    commitState(state);
    return updated;
  },

  getDailyReport(date: string): DailyReport {
    const state = getState();
    if (state.activeRole === "admin" && autoCloseDemoPastDays(state, date, date)) {
      commitState(state);
    }
    return getDailyReportData(state, date);
  },

  closeDailySettlement(date: string): void {
    const state = getState();
    if (state.activeRole !== "admin") {
      throw new ApiError(
        "Seu perfil não possui permissão para fechar o caixa.",
        403,
      );
    }
    if (date > (state.seedDate || getToday())) {
      throw new ApiError("Não é possível fechar um dia futuro.", 400);
    }
    if (state.closedSettlements[date]) {
      throw new ApiError("Este caixa já foi fechado.", 409);
    }

    state.closedSettlements[date] = buildClosedSnapshotForDate(
      state,
      date,
      new Date().toISOString(),
      "manual",
    );
    commitState(state);
  },

  getPeriodicReport(
    period: Period,
    date: string,
    untilDate?: string,
  ): PeriodicReport {
    const state = getState();
    if (state.activeRole !== "admin") {
      throw new ApiError(
        "Este relatório é restrito ao perfil administrador.",
        403,
      );
    }
    const { startDate, inclusiveEndDate } = getPeriodBounds(period, date);
    const effectiveEnd =
      untilDate && untilDate >= startDate && untilDate < inclusiveEndDate
        ? untilDate
        : inclusiveEndDate;
    if (autoCloseDemoPastDays(state, startDate, effectiveEnd)) {
      commitState(state);
    }
    return getPeriodicReportData(state, period, date, untilDate);
  },

  listProducts(params?: ListProductsParams): Product[] {
    const state = getState();
    if (params?.includeInactive && state.activeRole !== "admin") {
      throw new ApiError(
        "Apenas administradores podem listar produtos inativos.",
        403,
      );
    }

    const q = params?.q ? normalizeSearchText(params.q) : "";
    return state.products
      .filter((product) => {
        if (!params?.includeInactive && !product.active) return false;
        if (params?.category && product.category !== params.category) {
          return false;
        }
        if (q) {
          const haystack = normalizeSearchText(
            `${product.name} ${product.description ?? ""}`,
          );
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const categoryDiff = a.category.localeCompare(b.category);
        if (categoryDiff !== 0) return categoryDiff;
        return a.name.localeCompare(b.name, "pt-BR");
      });
  },

  createProduct(input: CreateProductInput): Product {
    const state = getState();
    if (state.activeRole !== "admin") {
      throw new ApiError("Acesso restrito ao administrador.", 403);
    }

    const name = input.name.trim();
    if (!name) {
      throw new ApiError("Nome do produto é obrigatório.", 400);
    }
    if (!Number.isInteger(input.priceCents) || input.priceCents < 1) {
      throw new ApiError("Preço deve ser um inteiro >= 1 centavo.", 400);
    }

    const duplicate = state.products.some(
      (item) => item.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      throw new ApiError("Já existe um produto com este nome.", 409);
    }

    const nowIso = new Date().toISOString();
    const created: Product = {
      id: `prod-demo-${state.nextIds.product++}`,
      name,
      category: input.category,
      description: input.description?.trim() || null,
      priceCents: Math.trunc(input.priceCents),
      imageUrl: null,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.products.push(created);
    commitState(state);
    return created;
  },

  updateProduct(id: string, input: UpdateProductInput): Product {
    const state = getState();
    if (state.activeRole !== "admin") {
      throw new ApiError("Acesso restrito ao administrador.", 403);
    }

    const product = state.products.find((item) => item.id === id);
    if (!product) {
      throw new ApiError("Produto não encontrado.", 404);
    }

    if (input.name !== undefined) {
      const nextName = input.name.trim();
      if (!nextName) {
        throw new ApiError("Nome do produto é obrigatório.", 400);
      }
      const duplicate = state.products.some(
        (item) =>
          item.id !== id &&
          item.name.trim().toLowerCase() === nextName.toLowerCase(),
      );
      if (duplicate) {
        throw new ApiError("Já existe um produto com este nome.", 409);
      }
      product.name = nextName;
    }

    if (input.category !== undefined) {
      product.category = input.category;
    }

    if (input.priceCents !== undefined) {
      if (!Number.isInteger(input.priceCents) || input.priceCents < 1) {
        throw new ApiError("Preço deve ser um inteiro >= 1 centavo.", 400);
      }
      product.priceCents = Math.trunc(input.priceCents);
    }

    if (input.description !== undefined) {
      product.description = input.description?.trim() || null;
    }

    if (input.active !== undefined) {
      product.active = input.active;
    }

    product.updatedAt = new Date().toISOString();
    commitState(state);
    return { ...product };
  },

  async uploadProductImage(id: string, file: File | Blob): Promise<Product> {
    const state = getState();
    if (state.activeRole !== "admin") {
      throw new ApiError("Acesso restrito ao administrador.", 403);
    }

    const product = state.products.find((item) => item.id === id);
    if (!product) {
      throw new ApiError("Produto não encontrado.", 404);
    }

    if (!isAllowedProductImageType(file.type)) {
      throw new ApiError(
        "Formato de imagem inválido. Envie JPG, PNG ou WebP.",
        400,
      );
    }
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
      throw new ApiError("A imagem ultrapassa o limite máximo de 8 MB.", 413);
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(new Error("Não foi possível ler a imagem."));
        }
      };
      reader.onerror = () =>
        reject(new Error("Não foi possível ler a imagem."));
      reader.readAsDataURL(file);
    });

    product.imageUrl = dataUrl;
    product.updatedAt = new Date().toISOString();
    for (const sale of state.productSales) {
      if (sale.productId === id) {
        sale.productImageUrl = dataUrl;
      }
    }
    commitState(state);
    return { ...product };
  },

  deleteProductImage(id: string): Product {
    const state = getState();
    if (state.activeRole !== "admin") {
      throw new ApiError("Acesso restrito ao administrador.", 403);
    }

    const product = state.products.find((item) => item.id === id);
    if (!product) {
      throw new ApiError("Produto não encontrado.", 404);
    }

    product.imageUrl = null;
    product.updatedAt = new Date().toISOString();
    for (const sale of state.productSales) {
      if (sale.productId === id) {
        sale.productImageUrl = null;
      }
    }
    commitState(state);
    return { ...product };
  },

  createProductSale(input: CreateProductSaleInput): ProductSale {
    const state = getState();
    const product = state.products.find((item) => item.id === input.productId);
    if (!product || !product.active) {
      throw new ApiError("Produto não encontrado ou inativo.", 404);
    }

    const quantity = input.quantity ?? 1;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new ApiError("Quantidade deve ser entre 1 e 100.", 400);
    }

    const client = input.clientId
      ? state.clients.find((item) => item.id === input.clientId)
      : undefined;
    if (input.clientId && !client) {
      throw new ApiError("Cliente não encontrado.", 404);
    }

    const nowIso = new Date().toISOString();
    const occurredAt = input.occurredAt ?? nowIso;
    const author = getActiveAuthor(state);

    const created: DemoPersistedProductSale = {
      id: `psale-demo-${state.nextIds.productSale++}`,
      productId: product.id,
      productName: product.name,
      productCategory: product.category,
      productImageUrl: product.imageUrl,
      clientId: client?.id ?? null,
      clientName: client?.name ?? null,
      quantity,
      unitPriceCents: product.priceCents,
      totalCents: product.priceCents * quantity,
      paymentMethod: input.paymentMethod,
      occurredAt,
      notes: input.notes?.trim() || null,
      createdAt: nowIso,
      createdBy: author,
      canceledAt: null,
      cancellationReason: null,
    };

    state.productSales.unshift(created);
    commitState(state);
    return created;
  },

  listProductSales(date: string): ProductSale[] {
    const state = getState();
    const isOperator = state.activeRole === "daily_operator";
    const activeOperatorId = getDemoUserAccount(state.activeRole).id;

    return state.productSales
      .filter((sale) => {
        if (sale.canceledAt) return false;
        if (toSaoPauloIsoDate(sale.occurredAt) !== date) return false;
        if (isOperator && sale.createdBy?.id !== activeOperatorId) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  },

  cancelProductSale(
    saleId: string,
    reason?: string,
  ): CancelProductSaleResponse {
    const state = getState();
    const sale = state.productSales.find((item) => item.id === saleId);
    if (!sale) {
      throw new ApiError("Venda de produto não encontrada.", 404);
    }
    if (sale.canceledAt) {
      throw new ApiError("Esta venda já foi cancelada.", 409);
    }

    const activeAccount = getDemoUserAccount(state.activeRole);
    if (
      state.activeRole !== "admin" &&
      sale.createdBy?.id !== activeAccount.id
    ) {
      throw new ApiError(
        "Você não tem permissão para cancelar esta venda.",
        403,
      );
    }

    const canceledAt = new Date().toISOString();
    sale.canceledAt = canceledAt;
    sale.cancellationReason = reason?.trim() || null;
    commitState(state);

    return {
      id: sale.id,
      canceledAt,
      cancellationReason: sale.cancellationReason,
    };
  },
};

export function formatDemoToday(): string {
  return getToday();
}
