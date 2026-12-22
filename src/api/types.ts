import type { UserRole } from "../auth/roles";

export type PaymentMethod =
  | "cash"
  | "pix"
  | "credit_card"
  | "debit_card"
  | "other";

export type ExpensePaymentMethod =
  | "cash"
  | "pix"
  | "credit_card"
  | "debit_card"
  | "boleto"
  | "other";

export type Period = "week" | "month" | "quarter" | "semester" | "year";

export type ProductCategory =
  | "pomade"
  | "beverage"
  | "apparel"
  | "watch"
  | "other";

export type Product = {
  id: string;
  name: string;
  category: ProductCategory;
  description: string | null;
  priceCents: number;
  imageUrl: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ListProductsParams = {
  category?: ProductCategory;
  q?: string;
  includeInactive?: boolean;
};

export type CreateProductInput = {
  name: string;
  category: ProductCategory;
  priceCents: number;
  description?: string | null;
};

export type UpdateProductInput = {
  name?: string;
  category?: ProductCategory;
  priceCents?: number;
  description?: string | null;
  active?: boolean;
};

export type CreateProductSaleInput = {
  productId: string;
  paymentMethod: PaymentMethod;
  quantity?: number;
  clientId?: string;
  occurredAt?: string;
  notes?: string;
};

export type ProductSale = {
  id: string;
  productId: string;
  productName: string;
  productCategory: ProductCategory;
  productImageUrl: string | null;
  clientId: string | null;
  clientName: string | null;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  paymentMethod: PaymentMethod;
  occurredAt: string;
  notes: string | null;
  createdAt: string;
  createdBy: ServiceRecordAuthor | null;
};

export type CancelProductSaleResponse = {
  id: string;
  canceledAt: string;
  cancellationReason: string | null;
};

export type ProductReportItem = {
  productId: string;
  productName: string;
  category: ProductCategory;
  saleCount: number;
  unitsCount: number;
  totalCents: number;
};

export type ProductCategoryReportItem = {
  category: ProductCategory;
  saleCount: number;
  unitsCount: number;
  totalCents: number;
};

export type UserProfile = {
  id: string;
  authUserId: string;
  name: string;
  role: UserRole;
};

export type ServiceType = {
  id: string;
  name: string;
  description?: string | null;
  priceCents: number;
};

export type ClientPackStatus = "active" | "exhausted" | "cancelled" | "canceled";

export type ClientActivePackSummary = {
  id: string;
  packPlanId: string;
  planName: string;
  totalCuts: number;
  usedCuts: number;
  remainingCuts: number;
  status: ClientPackStatus;
  needsRenewal: boolean;
  purchasedAt?: string;
};

export type ClientLoyaltySummary = {
  currentCuts: number;
  targetCuts: number;
  remainingCuts: number;
  freeCutAvailable: boolean;
  totalRewardsRedeemed: number;
};

export type Client = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  cpf: string | null;
  notes: string | null;
  active: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  hasPackProfile: boolean;
  activePack: ClientActivePackSummary | null;
  loyalty: ClientLoyaltySummary;
};

export type ClientsListResponse = {
  items: Client[];
  total: number;
  limit: number;
  offset: number;
};

export type CreateClientInput = {
  name: string;
  phone: string;
  email?: string | null;
  cpf?: string | null;
  notes?: string | null;
};

export type UpdateClientInput = {
  name?: string;
  phone?: string;
  email?: string | null;
  cpf?: string | null;
  notes?: string | null;
  active?: boolean;
};

export type PackPlan = {
  id: string;
  name: string;
  priceCents: number;
  totalCuts: number;
  unitCutPriceCents: number;
  active?: boolean;
};

export type CreateClientPackInput = {
  clientId: string;
  packPlanId: string;
  paymentMethod: PaymentMethod;
  redeemFirstCut?: boolean;
  tipCents?: number;
  tipPaymentMethod?: PaymentMethod;
  email?: string;
  cpf?: string;
  notes?: string;
};

export type PackConsumption = {
  id: string;
  occurredAt: string;
  priceCents: number;
  tipCents: number;
  notes?: string | null;
  createdBy: ServiceRecordAuthor | null;
};

export type ClientPackDetail = {
  id: string;
  clientId?: string;
  packPlanId: string;
  planName: string;
  totalCuts: number;
  usedCuts: number;
  remainingCuts: number;
  needsRenewal: boolean;
  status: ClientPackStatus;
  priceCents: number;
  unitCutPriceCents: number;
  paymentMethod?: PaymentMethod;
  notes?: string | null;
  purchasedAt: string;
  createdBy?: ServiceRecordAuthor | string | null;
  consumptions?: PackConsumption[];
};

export type CreateServiceRecordInput =
  | {
      serviceTypeId: string;
      paymentMethod: PaymentMethod;
      clientId?: string;
      useActivePack?: false;
      useLoyaltyReward?: false;
      tipCents?: number;
      tipPaymentMethod?: PaymentMethod;
      occurredAt?: string;
      notes?: string;
    }
  | {
      clientId: string;
      useActivePack: true;
      clientPackId?: string;
      useLoyaltyReward?: false;
      tipCents?: number;
      tipPaymentMethod?: PaymentMethod;
      occurredAt?: string;
      notes?: string;
    }
  | {
      clientId: string;
      useLoyaltyReward: true;
      serviceTypeId?: string;
      paymentMethod?: PaymentMethod;
      tipCents?: number;
      tipPaymentMethod?: PaymentMethod;
      occurredAt?: string;
      notes?: string;
    };

export type ServiceRecord = {
  id: string;
  serviceTypeId: string;
  serviceName: string;
  priceCents: number;
  tipCents: number;
  totalCents: number;
  operatorShareCents: number;
  adminShareCents: number;
  paymentMethod: PaymentMethod;
  tipPaymentMethod: PaymentMethod | null;
  occurredAt: string;
  notes?: string | null;
  createdAt: string;
  createdBy: ServiceRecordAuthor | null;
  clientId?: string | null;
  clientName?: string | null;
  clientPackId?: string | null;
  isLoyaltyReward?: boolean;
  countsForLoyalty?: boolean;
  packSummary?: ClientActivePackSummary | null;
  loyaltySummary?: ClientLoyaltySummary | null;
  status?: string;
  canceledAt?: string | null;
  cancelledAt?: string | null;
};

export type CancelServiceRecordResponse = {
  id: string;
  clientId?: string | null;
  canceledAt: string;
  cancellationReason?: string | null;
  packSummary?: ClientActivePackSummary | null;
  loyaltySummary?: ClientLoyaltySummary | null;
};

export type ClientServiceRecordsFilterType =
  | "all"
  | "standalone"
  | "pack"
  | "loyalty";

export type ClientServiceRecordsSummary = {
  totalServicesCount: number;
  standaloneServicesCount: number;
  packServicesCount: number;
  loyaltyServicesCount: number;
  lastServiceAt: string | null;
};

export type ClientServiceRecordItem = {
  id: string;
  serviceTypeId: string;
  serviceName: string;
  clientId: string;
  clientName: string;
  clientPackId: string | null;
  packPlanName: string | null;
  isPackCut: boolean;
  isLoyaltyReward: boolean;
  countsForLoyalty: boolean;
  priceCents: number;
  tipCents: number;
  totalCents: number;
  paymentMethod: PaymentMethod | null;
  tipPaymentMethod: PaymentMethod | null;
  occurredAt: string;
  notes: string | null;
  canceledAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
  createdBy: ServiceRecordAuthor | null;
};

export type ClientServiceRecordsResponse = {
  summary: ClientServiceRecordsSummary;
  items: ClientServiceRecordItem[];
  total: number;
  limit: number;
  offset: number;
};

export type ServiceRecordAuthor = {
  id: string;
  name: string;
  role: UserRole;
};

export type CreateExpenseInput = {
  description: string;
  amountCents: number;
  category?: string;
  paymentMethod: ExpensePaymentMethod;
  dueDate: string;
  notes?: string;
  paid?: boolean;
};

export type Expense = {
  id: string;
  description: string;
  amountCents: number;
  category: string | null;
  paymentMethod: ExpensePaymentMethod;
  dueDate: string;
  notes: string | null;
  paidAt: string | null;
  createdAt: string;
};

export type PushPublicKeyResponse = {
  enabled: boolean;
  publicKey: string | null;
};

export type PushSubscriptionPayload = {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
};

export type ServiceSummary = {
  serviceTypeId: string;
  serviceName: string;
  quantity: number;
  totalCents: number;
};

export type PaymentSummary = {
  paymentMethod: PaymentMethod;
  quantity: number;
  servicesCents: number;
  productsCents?: number;
  tipsCents: number;
  totalCents: number;
};

export type ExpensePaymentSummary = {
  paymentMethod: ExpensePaymentMethod;
  quantity: number;
  totalCents: number;
};

export type SettlementOperator = {
  userId: string;
  userName: string;
  grossServicesCents: number;
  tipsCents: number;
  operatorShareCents: number;
  adminShareCents: number;
  serviceCount: number;
  packCutsCount?: number;
  packCommissionCents?: number;
  loyaltyCutsCount?: number;
  loyaltyCommissionCents?: number;
};

export type SettlementAdminSummary = {
  ownServicesCents: number;
  tipsCents: number;
  dailyOperatorsShareCents: number;
  productSalesCents?: number;
  totalDueCents: number;
};

export type SettlementDifferences = {
  adminTotalDueCents: number;
  dailyOperatorsTotalDueCents: number;
};

export type SettlementClosureType = "manual" | "automatic";

export type ClosedSettlement = {
  settlementId: string;
  status: "closed";
  closureType?: SettlementClosureType;
  closedAt: string | null;
  closedBy: { userId: string; userName: string } | null;
  admin: SettlementAdminSummary;
  dailyOperators: SettlementOperator[];
  dailyOperatorsTipsCents?: number;
  dailyOperatorsTotalDueCents: number;
  grossServicesCents: number;
  tipsCents?: number;
  unidentifiedServicesCents: number;
  unidentifiedServiceCount: number;
  packSalesCents?: number;
  productSalesCents?: number;
  packCommissionDeductionCents?: number;
  loyaltyCommissionDeductionCents?: number;
};

export type DailyReportSettlement = {
  calculationStatus: "open" | "calculated";
  persistenceStatus: "not_closed" | "closed";
  admin: SettlementAdminSummary;
  dailyOperators: SettlementOperator[];
  grossServicesCents: number;
  tipsCents: number;
  dailyOperatorsTipsCents: number;
  dailyOperatorsTotalDueCents: number;
  adminTotalDueCents: number;
  unidentifiedServicesCents: number;
  unidentifiedServiceCount: number;
  packSalesCents?: number;
  productSalesCents?: number;
  packCommissionDeductionCents?: number;
  loyaltyCommissionDeductionCents?: number;
  closedSettlement: ClosedSettlement | null;
  hasDifferenceFromCurrentCalculation: boolean;
  differences: SettlementDifferences | null;
};

export type SettlementDaySummary = {
  date: string;
  status: "open" | "closed";
  closureType?: SettlementClosureType | null;
  adminTotalDueCents: number;
  dailyOperatorsTotalDueCents: number;
};

export type PeriodicSettlement = {
  periodStartDate: string;
  periodEndDate: string;
  calculationMode: "daily_snapshots_and_open_days";
  adminOwnServicesCents: number;
  adminTipsCents?: number;
  dailyOperatorsGrossServicesCents: number;
  dailyOperatorsTipsCents?: number;
  dailyOperatorsShareCents: number;
  adminDailyOperatorsShareCents: number;
  adminTotalDueCents: number;
  dailyOperatorsTotalDueCents: number;
  unidentifiedServicesCents: number;
  unidentifiedServiceCount: number;
  packSalesCents?: number;
  productSalesCents?: number;
  packCommissionDeductionCents?: number;
  loyaltyCommissionDeductionCents?: number;
  dailyOperators: SettlementOperator[];
  days: SettlementDaySummary[];
  closedDaysCount: number;
  openDaysCount: number;
};

export type OperatorDailyShare = {
  userId: string;
  userName: string;
  serviceCount: number;
  grossServicesCents: number;
  tipsCents: number;
  grossRevenueCents: number;
  operatorShareCents: number;
  adminShareCents: number;
  sharePercentage: 50;
  packCutsCount?: number;
  packCutsReferenceCents?: number;
  packCommissionCents?: number;
  loyaltyCutsCount?: number;
  loyaltyCutsReferenceCents?: number;
  loyaltyCommissionCents?: number;
};

export type UserServiceSummary = {
  serviceTypeId: string;
  serviceName: string;
  quantity: number;
  totalCents: number;
  operatorShareCents?: number;
  adminShareCents?: number;
};

export type DailyUserServiceSummary = UserServiceSummary & {
  operatorShareCents: number;
  adminShareCents: number;
};

export type UserReportSummary = {
  userId: string | null;
  userName: string;
  role: UserRole | null;
  serviceCount: number;
  grossServicesCents?: number;
  tipsCents?: number;
  grossRevenueCents: number;
  operatorShareCents?: number;
  adminShareCents?: number;
  packCutsCount?: number;
  packCutsReferenceCents?: number;
  packCommissionCents?: number;
  loyaltyCutsCount?: number;
  loyaltyCutsReferenceCents?: number;
  loyaltyCommissionCents?: number;
  services: UserServiceSummary[];
};

export type DailyUserReportSummary = Omit<
  UserReportSummary,
  "services" | "grossServicesCents" | "tipsCents"
> & {
  grossServicesCents: number;
  tipsCents: number;
  operatorShareCents: number;
  adminShareCents: number;
  services: DailyUserServiceSummary[];
};

export type DailyReport = {
  date: string;
  services: ServiceSummary[];
  paymentMethods: PaymentSummary[];
  serviceCount: number;
  grossServicesCents: number;
  grossProductsCents?: number;
  productSalesCount?: number;
  productUnitsCount?: number;
  products?: ProductReportItem[];
  productsByCategory?: ProductCategoryReportItem[];
  tipsCents: number;
  grossRevenueCents: number;
  packSalesCents?: number;
  packSalesCount?: number;
  packCutsCount?: number;
  loyaltyCutsCount?: number;
  operatorShare: OperatorDailyShare | null;
  users: DailyUserReportSummary[];
  settlement: DailyReportSettlement | null;
};

export type FlexibleOperatorSummary = {
  userId: string;
  userName: string;
  serviceCount: number;
  grossServicesCents: number;
  tipsCents: number;
  expenseCents: number;
  adminShareCents: number;
  packCutsCount?: number;
  packCommissionCents?: number;
  loyaltyCutsCount?: number;
  loyaltyCommissionCents?: number;
};

export type FlexibleOperatorsExpense = {
  totalCents: number;
  grossServicesCents: number;
  tipsCents: number;
  adminShareCents: number;
  serviceCount: number;
  isFlexible: boolean;
  packCutsCount?: number;
  packCommissionCents?: number;
  loyaltyCutsCount?: number;
  loyaltyCommissionCents?: number;
  operators: FlexibleOperatorSummary[];
};

export type PeriodicReport = {
  period: Period;
  startDate: string;
  endDate: string;
  serviceCount: number;
  grossServicesCents: number;
  grossProductsCents?: number;
  productSalesCount?: number;
  productUnitsCount?: number;
  products?: ProductReportItem[];
  productsByCategory?: ProductCategoryReportItem[];
  tipsCents: number;
  grossRevenueCents: number;
  packSalesCents?: number;
  packSalesCount?: number;
  expenseCount: number;
  expensesCents: number;
  dailyOperatorsExpenseCents: number;
  dailyOperatorsExpense: FlexibleOperatorsExpense;
  totalExpensesCents: number;
  netRevenueCents: number;
  expensesByPaymentMethod: ExpensePaymentSummary[];
  users: UserReportSummary[];
  settlement: PeriodicSettlement | null;
};
