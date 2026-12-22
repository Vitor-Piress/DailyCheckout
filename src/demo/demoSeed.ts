import type {
  Client,
  ClientActivePackSummary,
  ClientLoyaltySummary,
  ClientPackDetail,
  ClosedSettlement,
  Expense,
  PackPlan,
  Product,
  ProductCategory,
  ProductSale,
  ServiceRecord,
  ServiceRecordAuthor,
  ServiceType,
} from "../api/types";
import type { UserRole } from "../auth/roles";
import { addDaysToIsoDate, getToday } from "../lib/formatters";

export type DemoUserAccount = {
  id: string;
  authUserId: string;
  name: string;
  email: string;
  role: UserRole;
};

export type DemoPersistedPack = ClientPackDetail & {
  clientId: string;
};

export type DemoPersistedServiceRecord = ServiceRecord & {
  cancellationReason?: string | null;
};

export type DemoPersistedProductSale = ProductSale & {
  canceledAt?: string | null;
  cancellationReason?: string | null;
};

export type DemoState = {
  version: 3;
  seedDate: string;
  activeRole: UserRole;
  serviceTypes: ServiceType[];
  packPlans: PackPlan[];
  products: Product[];
  clients: Client[];
  packs: DemoPersistedPack[];
  serviceRecords: DemoPersistedServiceRecord[];
  productSales: DemoPersistedProductSale[];
  expenses: Expense[];
  closedSettlements: Record<string, ClosedSettlement>;
  nextIds: {
    client: number;
    pack: number;
    record: number;
    expense: number;
    product: number;
    productSale: number;
  };
};

export const DEMO_ADMIN_USER: DemoUserAccount = {
  id: "demo-user-admin",
  authUserId: "demo-auth-admin",
  name: "Carlos Mendes",
  email: "carlos@barbearia.demo",
  role: "admin",
};

export const DEMO_OPERATOR_PRIMARY: DemoUserAccount = {
  id: "demo-user-op-1",
  authUserId: "demo-auth-op-1",
  name: "Rafael Costa",
  email: "rafael@barbearia.demo",
  role: "daily_operator",
};

export const DEMO_OPERATOR_SECONDARY: DemoUserAccount = {
  id: "demo-user-op-2",
  authUserId: "demo-auth-op-2",
  name: "Lucas Ferreira",
  email: "lucas@barbearia.demo",
  role: "daily_operator",
};

export const DEMO_SERVICE_TYPES: ServiceType[] = [
  {
    id: "svc-corte-masculino",
    name: "Corte Masculino",
    description: "Corte tradicional ou degradê com finalização",
    priceCents: 4500,
  },
  {
    id: "svc-cabelo-barba",
    name: "Cabelo e Barba",
    description: "Combo completo com toalha quente e acabamento",
    priceCents: 7500,
  },
  {
    id: "svc-barba",
    name: "Barba",
    description: "Alinhamento, navalha e hidratação",
    priceCents: 3500,
  },
  {
    id: "svc-corte-infantil",
    name: "Corte Infantil",
    description: "Atendimento especial para crianças até 12 anos",
    priceCents: 3500,
  },
  {
    id: "svc-maquina-barba",
    name: "Máquina Barba",
    description: "Aparo uniforme na máquina sem navalha",
    priceCents: 2500,
  },
  {
    id: "svc-sobrancelha",
    name: "Sobrancelha Navalhada",
    description: "Design e limpeza na navalha",
    priceCents: 1500,
  },
];

export const DEMO_PACK_PLANS: PackPlan[] = [
  {
    id: "plan-2-cortes",
    name: "Pacote 2 Cortes",
    priceCents: 7600,
    totalCuts: 2,
    unitCutPriceCents: 3800,
    active: true,
  },
  {
    id: "plan-4-cortes",
    name: "Pacote 4 Cortes",
    priceCents: 14000,
    totalCuts: 4,
    unitCutPriceCents: 3500,
    active: true,
  },
  {
    id: "plan-8-cortes",
    name: "Pacote 8 Cortes",
    priceCents: 26400,
    totalCuts: 8,
    unitCutPriceCents: 3300,
    active: true,
  },
];

export const DEMO_PRODUCTS: Omit<Product, "createdAt" | "updatedAt">[] = [
  {
    id: "prod-pomada-matte",
    name: "Pomada Matte 80g",
    category: "pomade",
    description: "Fixação forte com efeito seco",
    priceCents: 4500,
    imageUrl: null,
    active: true,
  },
  {
    id: "prod-pomada-teia",
    name: "Pomada Efeito Teia 100g",
    category: "pomade",
    description: "Modelagem flexível e brilho natural",
    priceCents: 5000,
    imageUrl: null,
    active: true,
  },
  {
    id: "prod-agua-mineral",
    name: "Água Mineral 500ml",
    category: "beverage",
    description: "Sem gás gelada",
    priceCents: 500,
    imageUrl: null,
    active: true,
  },
  {
    id: "prod-cerveja-long",
    name: "Cerveja Long Neck",
    category: "beverage",
    description: "Puro malte 330ml",
    priceCents: 1200,
    imageUrl: null,
    active: true,
  },
  {
    id: "prod-camiseta-classica",
    name: "Camiseta Barbearia Preta",
    category: "apparel",
    description: "Algodão 30.1 penteado",
    priceCents: 8900,
    imageUrl: null,
    active: true,
  },
  {
    id: "prod-relogio-minimal",
    name: "Relógio Couro Minimal",
    category: "watch",
    description: "Pulseira de couro sintético",
    priceCents: 18900,
    imageUrl: null,
    active: true,
  },
  {
    id: "prod-oleo-barba",
    name: "Óleo para Barba 30ml",
    category: "other",
    description: "Hidratação diária amadeirada",
    priceCents: 3800,
    imageUrl: null,
    active: true,
  },
  {
    id: "prod-pente-madeira",
    name: "Pente de Madeira Pocket",
    category: "other",
    description: "Modelo antigo fora de linha",
    priceCents: 2200,
    imageUrl: null,
    active: false,
  },
];

function authorOf(user: DemoUserAccount): ServiceRecordAuthor {
  return {
    id: user.id,
    name: user.name,
    role: user.role,
  };
}

function saoPauloTimestamp(isoDate: string, timeHHMM: string): string {
  return new Date(`${isoDate}T${timeHHMM}:00-03:00`).toISOString();
}

function buildLoyaltySummary(
  currentCuts: number,
  totalRewardsRedeemed = 0,
): ClientLoyaltySummary {
  const targetCuts = 10;
  const clamped = Math.max(0, Math.min(targetCuts, currentCuts));
  return {
    currentCuts: clamped,
    targetCuts,
    remainingCuts: Math.max(0, targetCuts - clamped),
    freeCutAvailable: clamped >= targetCuts,
    totalRewardsRedeemed,
  };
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

function getPreviousMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split("-").map(Number);
  if (month === 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${String(month - 1).padStart(2, "0")}`;
}

export function createDemoSeedState(
  initialRole: UserRole = "admin",
): DemoState {
  const today = getToday();
  const currentMonth = today.slice(0, 7);
  const previousMonth = getPreviousMonth(currentMonth);

  const serviceById = new Map(
    DEMO_SERVICE_TYPES.map((service) => [service.id, service]),
  );
  const planById = new Map(DEMO_PACK_PLANS.map((plan) => [plan.id, plan]));

  const adminAuthor = authorOf(DEMO_ADMIN_USER);
  const rafaelAuthor = authorOf(DEMO_OPERATOR_PRIMARY);
  const lucasAuthor = authorOf(DEMO_OPERATOR_SECONDARY);

  const pack1Plan = planById.get("plan-4-cortes")!;
  const pack2Plan = planById.get("plan-4-cortes")!;
  const pack3Plan = planById.get("plan-4-cortes")!;
  const pack4Plan = planById.get("plan-8-cortes")!;
  const pack5Plan = planById.get("plan-2-cortes")!;
  const pack6Plan = planById.get("plan-2-cortes")!;

  const packs: DemoPersistedPack[] = [
    {
      id: "pack-demo-1",
      clientId: "cli-demo-1",
      packPlanId: pack1Plan.id,
      planName: pack1Plan.name,
      totalCuts: pack1Plan.totalCuts,
      usedCuts: 2,
      remainingCuts: 2,
      needsRenewal: false,
      status: "active",
      priceCents: pack1Plan.priceCents,
      unitCutPriceCents: pack1Plan.unitCutPriceCents,
      paymentMethod: "pix",
      notes: "Plano mensal recorrente",
      purchasedAt: saoPauloTimestamp(addDaysToIsoDate(today, -14), "10:15"),
      createdBy: adminAuthor,
    },
    {
      id: "pack-demo-2",
      clientId: "cli-demo-3",
      packPlanId: pack2Plan.id,
      planName: pack2Plan.name,
      totalCuts: pack2Plan.totalCuts,
      usedCuts: 4,
      remainingCuts: 0,
      needsRenewal: true,
      status: "exhausted",
      priceCents: pack2Plan.priceCents,
      unitCutPriceCents: pack2Plan.unitCutPriceCents,
      paymentMethod: "credit_card",
      notes: "Renovar na próxima visita",
      purchasedAt: saoPauloTimestamp(addDaysToIsoDate(today, -28), "15:20"),
      createdBy: adminAuthor,
    },
    {
      id: "pack-demo-3",
      clientId: "cli-demo-5",
      packPlanId: pack3Plan.id,
      planName: pack3Plan.name,
      totalCuts: pack3Plan.totalCuts,
      usedCuts: 3,
      remainingCuts: 1,
      needsRenewal: false,
      status: "active",
      priceCents: pack3Plan.priceCents,
      unitCutPriceCents: pack3Plan.unitCutPriceCents,
      paymentMethod: "debit_card",
      notes: null,
      purchasedAt: saoPauloTimestamp(addDaysToIsoDate(today, -19), "11:40"),
      createdBy: rafaelAuthor,
    },
    {
      id: "pack-demo-4",
      clientId: "cli-demo-7",
      packPlanId: pack4Plan.id,
      planName: pack4Plan.name,
      totalCuts: pack4Plan.totalCuts,
      usedCuts: 1,
      remainingCuts: 7,
      needsRenewal: false,
      status: "active",
      priceCents: pack4Plan.priceCents,
      unitCutPriceCents: pack4Plan.unitCutPriceCents,
      paymentMethod: "pix",
      notes: "Venda com 1º corte descontado na hora",
      purchasedAt: saoPauloTimestamp(today, "10:05"),
      createdBy: rafaelAuthor,
    },
    {
      id: "pack-demo-5",
      clientId: "cli-demo-9",
      packPlanId: pack5Plan.id,
      planName: pack5Plan.name,
      totalCuts: pack5Plan.totalCuts,
      usedCuts: 1,
      remainingCuts: 1,
      needsRenewal: false,
      status: "active",
      priceCents: pack5Plan.priceCents,
      unitCutPriceCents: pack5Plan.unitCutPriceCents,
      paymentMethod: "cash",
      notes: null,
      purchasedAt: saoPauloTimestamp(addDaysToIsoDate(today, -7), "17:10"),
      createdBy: adminAuthor,
    },
    {
      id: "pack-demo-6",
      clientId: "cli-demo-10",
      packPlanId: pack6Plan.id,
      planName: pack6Plan.name,
      totalCuts: pack6Plan.totalCuts,
      usedCuts: 0,
      remainingCuts: 2,
      needsRenewal: false,
      status: "cancelled",
      priceCents: pack6Plan.priceCents,
      unitCutPriceCents: pack6Plan.unitCutPriceCents,
      paymentMethod: "pix",
      notes: "Cliente optou por atendimento avulso",
      purchasedAt: saoPauloTimestamp(addDaysToIsoDate(today, -32), "14:00"),
      createdBy: adminAuthor,
    },
  ];

  const clients: Client[] = [
    {
      id: "cli-demo-1",
      name: "Gabriel Almeida",
      phone: "11984123310",
      email: "gabriel.almeida@email.com",
      cpf: "38491022841",
      notes: "Prefere degradê baixo na lateral",
      active: true,
      createdBy: adminAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -90), "09:30"),
      updatedAt: saoPauloTimestamp(addDaysToIsoDate(today, -5), "16:20"),
      hasPackProfile: true,
      activePack: toPackSummary(packs[0]),
      loyalty: buildLoyaltySummary(6, 0),
    },
    {
      id: "cli-demo-2",
      name: "Matheus Oliveira",
      phone: "11991457720",
      email: "matheus.oliveira@email.com",
      cpf: "41289033719",
      notes: "Gosta da barba alinhada na navalha",
      active: true,
      createdBy: adminAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -120), "11:00"),
      updatedAt: saoPauloTimestamp(addDaysToIsoDate(today, -2), "18:00"),
      hasPackProfile: true,
      activePack: null,
      loyalty: buildLoyaltySummary(10, 1),
    },
    {
      id: "cli-demo-3",
      name: "Felipe Santana",
      phone: "11972304481",
      email: "felipe.santana@email.com",
      cpf: "52910488230",
      notes: null,
      active: true,
      createdBy: rafaelAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -75), "14:15"),
      updatedAt: saoPauloTimestamp(addDaysToIsoDate(today, -6), "17:45"),
      hasPackProfile: true,
      activePack: toPackSummary(packs[1]),
      loyalty: buildLoyaltySummary(3, 0),
    },
    {
      id: "cli-demo-4",
      name: "Bruno Rodrigues",
      phone: "11996031184",
      email: "bruno.rodrigues@email.com",
      cpf: "61049277104",
      notes: "Falta apenas 1 corte para completar 10/10",
      active: true,
      createdBy: adminAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -85), "10:40"),
      updatedAt: saoPauloTimestamp(addDaysToIsoDate(today, -3), "15:10"),
      hasPackProfile: true,
      activePack: null,
      loyalty: buildLoyaltySummary(9, 0),
    },
    {
      id: "cli-demo-5",
      name: "Vinícius Pereira",
      phone: "11981775902",
      email: "vinicius.pereira@email.com",
      cpf: "29481055612",
      notes: "Último corte do pacote disponível",
      active: true,
      createdBy: rafaelAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -60), "16:00"),
      updatedAt: saoPauloTimestamp(addDaysToIsoDate(today, -3), "11:30"),
      hasPackProfile: true,
      activePack: toPackSummary(packs[2]),
      loyalty: buildLoyaltySummary(4, 0),
    },
    {
      id: "cli-demo-6",
      name: "Diego Carvalho",
      phone: "11993846209",
      email: null,
      cpf: null,
      notes: "Cliente novo via indicação",
      active: true,
      createdBy: lucasAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -18), "13:20"),
      updatedAt: saoPauloTimestamp(addDaysToIsoDate(today, -4), "13:20"),
      hasPackProfile: false,
      activePack: null,
      loyalty: buildLoyaltySummary(2, 0),
    },
    {
      id: "cli-demo-7",
      name: "Thiago Nascimento",
      phone: "11995118034",
      email: "thiago.nascimento@email.com",
      cpf: "73104922801",
      notes: "Atendimento quinzenal",
      active: true,
      createdBy: adminAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -110), "09:10"),
      updatedAt: saoPauloTimestamp(today, "10:05"),
      hasPackProfile: true,
      activePack: toPackSummary(packs[3]),
      loyalty: buildLoyaltySummary(5, 0),
    },
    {
      id: "cli-demo-8",
      name: "Leonardo Souza",
      phone: "11978221940",
      email: null,
      cpf: null,
      notes: null,
      active: true,
      createdBy: rafaelAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -65), "17:00"),
      updatedAt: saoPauloTimestamp(today, "11:20"),
      hasPackProfile: false,
      activePack: null,
      loyalty: buildLoyaltySummary(7, 0),
    },
    {
      id: "cli-demo-9",
      name: "André Martins",
      phone: "11986903511",
      email: "andre.martins@email.com",
      cpf: "19847266530",
      notes: "Resgatou cortesia fidelidade recentemente",
      active: true,
      createdBy: adminAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -140), "15:00"),
      updatedAt: saoPauloTimestamp(today, "14:40"),
      hasPackProfile: true,
      activePack: toPackSummary(packs[4]),
      loyalty: buildLoyaltySummary(0, 1),
    },
    {
      id: "cli-demo-10",
      name: "Rodrigo Lima",
      phone: "11994207055",
      email: "rodrigo.lima@email.com",
      cpf: "84520199374",
      notes: "Cabelo e barba sempre na sexta",
      active: true,
      createdBy: lucasAuthor.id,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -95), "18:10"),
      updatedAt: saoPauloTimestamp(today, "15:30"),
      hasPackProfile: true,
      activePack: null,
      loyalty: buildLoyaltySummary(8, 0),
    },
  ];

  const clientById = new Map(clients.map((client) => [client.id, client]));
  let recCounter = 1;

  function makeStandaloneRecord(params: {
    date: string;
    time: string;
    serviceId: string;
    paymentMethod: ServiceRecord["paymentMethod"];
    author: DemoUserAccount;
    clientId?: string;
    tipCents?: number;
    tipPaymentMethod?: ServiceRecord["paymentMethod"];
    countsForLoyalty?: boolean;
    notes?: string;
    canceled?: boolean;
    cancellationReason?: string;
  }): DemoPersistedServiceRecord {
    const service = serviceById.get(params.serviceId)!;
    const tipCents = params.tipCents ?? 0;
    const totalCents = service.priceCents + tipCents;
    const isOperator = params.author.role === "daily_operator";
    const operatorBase = isOperator ? Math.round(service.priceCents * 0.5) : 0;
    const operatorShareCents = isOperator ? operatorBase + tipCents : 0;
    const adminShareCents = isOperator
      ? service.priceCents - operatorBase
      : totalCents;
    const client = params.clientId ? clientById.get(params.clientId) : undefined;
    const occurredAt = saoPauloTimestamp(params.date, params.time);

    return {
      id: `rec-demo-${recCounter++}`,
      serviceTypeId: service.id,
      serviceName: service.name,
      priceCents: service.priceCents,
      tipCents,
      totalCents,
      operatorShareCents,
      adminShareCents,
      paymentMethod: params.paymentMethod,
      tipPaymentMethod:
        tipCents > 0 ? (params.tipPaymentMethod ?? params.paymentMethod) : null,
      occurredAt,
      notes: params.notes ?? null,
      createdAt: occurredAt,
      createdBy: authorOf(params.author),
      clientId: client?.id ?? null,
      clientName: client?.name ?? null,
      clientPackId: null,
      isLoyaltyReward: false,
      countsForLoyalty: Boolean(params.countsForLoyalty),
      loyaltySummary: client?.loyalty ?? null,
      packSummary: null,
      status: params.canceled ? "canceled" : "active",
      canceledAt: params.canceled ? occurredAt : null,
      cancelledAt: params.canceled ? occurredAt : null,
      cancellationReason: params.cancellationReason ?? null,
    };
  }

  function makePackRecord(params: {
    date: string;
    time: string;
    pack: DemoPersistedPack;
    author: DemoUserAccount;
    tipCents?: number;
    tipPaymentMethod?: ServiceRecord["paymentMethod"];
    notes?: string;
  }): DemoPersistedServiceRecord {
    const service = serviceById.get("svc-corte-masculino")!;
    const client = clientById.get(params.pack.clientId)!;
    const tipCents = params.tipCents ?? 0;
    const isOperator = params.author.role === "daily_operator";
    const operatorCommission = isOperator
      ? Math.round(params.pack.unitCutPriceCents * 0.5)
      : 0;
    const operatorShareCents = isOperator ? operatorCommission + tipCents : 0;
    const adminShareCents = isOperator
      ? params.pack.unitCutPriceCents - operatorCommission
      : tipCents;
    const occurredAt = saoPauloTimestamp(params.date, params.time);

    return {
      id: `rec-demo-${recCounter++}`,
      serviceTypeId: service.id,
      serviceName: service.name,
      priceCents: params.pack.unitCutPriceCents,
      tipCents,
      totalCents: tipCents,
      operatorShareCents,
      adminShareCents,
      paymentMethod: params.pack.paymentMethod ?? "pix",
      tipPaymentMethod:
        tipCents > 0 ? (params.tipPaymentMethod ?? "pix") : null,
      occurredAt,
      notes: params.notes ?? null,
      createdAt: occurredAt,
      createdBy: authorOf(params.author),
      clientId: client.id,
      clientName: client.name,
      clientPackId: params.pack.id,
      isLoyaltyReward: false,
      countsForLoyalty: false,
      packSummary: toPackSummary(params.pack),
      loyaltySummary: client.loyalty,
      status: "active",
      canceledAt: null,
      cancelledAt: null,
      cancellationReason: null,
    };
  }

  function makeLoyaltyRecord(params: {
    date: string;
    time: string;
    clientId: string;
    author: DemoUserAccount;
    tipCents?: number;
    tipPaymentMethod?: ServiceRecord["paymentMethod"];
    notes?: string;
  }): DemoPersistedServiceRecord {
    const service = serviceById.get("svc-corte-masculino")!;
    const client = clientById.get(params.clientId)!;
    const tipCents = params.tipCents ?? 0;
    const isOperator = params.author.role === "daily_operator";
    const commission = isOperator ? Math.round(service.priceCents * 0.5) : 0;
    const operatorShareCents = isOperator ? commission + tipCents : 0;
    const adminShareCents = isOperator
      ? service.priceCents - commission
      : tipCents;
    const occurredAt = saoPauloTimestamp(params.date, params.time);

    return {
      id: `rec-demo-${recCounter++}`,
      serviceTypeId: service.id,
      serviceName: service.name,
      priceCents: service.priceCents,
      tipCents,
      totalCents: tipCents,
      operatorShareCents,
      adminShareCents,
      paymentMethod: params.tipPaymentMethod ?? "pix",
      tipPaymentMethod: tipCents > 0 ? (params.tipPaymentMethod ?? "pix") : null,
      occurredAt,
      notes: params.notes ?? null,
      createdAt: occurredAt,
      createdBy: authorOf(params.author),
      clientId: client.id,
      clientName: client.name,
      clientPackId: null,
      isLoyaltyReward: true,
      countsForLoyalty: false,
      packSummary: null,
      loyaltySummary: client.loyalty,
      status: "active",
      canceledAt: null,
      cancelledAt: null,
      cancellationReason: null,
    };
  }

  const serviceRecords: DemoPersistedServiceRecord[] = [
    // --- HOJE (Caixa aberto, cenário completo para demonstração) ---
    makeStandaloneRecord({
      date: today,
      time: "09:15",
      serviceId: "svc-corte-masculino",
      paymentMethod: "pix",
      author: DEMO_ADMIN_USER,
    }),
    makePackRecord({
      date: today,
      time: "10:05",
      pack: packs[3], // Thiago Nascimento (1º corte do pacote vendido hoje)
      author: DEMO_OPERATOR_PRIMARY,
      tipCents: 1000,
      tipPaymentMethod: "pix",
      notes: "1º corte na ativação do pacote",
    }),
    makeStandaloneRecord({
      date: today,
      time: "10:45",
      serviceId: "svc-barba",
      paymentMethod: "debit_card",
      author: DEMO_OPERATOR_SECONDARY,
    }),
    makeStandaloneRecord({
      date: today,
      time: "11:20",
      serviceId: "svc-corte-masculino",
      paymentMethod: "credit_card",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-8",
      countsForLoyalty: true,
      tipCents: 500,
      tipPaymentMethod: "cash",
    }),
    makeStandaloneRecord({
      date: today,
      time: "13:30",
      serviceId: "svc-corte-infantil",
      paymentMethod: "cash",
      author: DEMO_ADMIN_USER,
    }),
    makeStandaloneRecord({
      date: today,
      time: "14:10",
      serviceId: "svc-sobrancelha",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_SECONDARY,
    }),
    makeLoyaltyRecord({
      date: today,
      time: "14:40",
      clientId: "cli-demo-9", // André Martins (cortesia 10/10 com gorjeta)
      author: DEMO_OPERATOR_PRIMARY,
      tipCents: 500,
      tipPaymentMethod: "pix",
      notes: "Resgate fidelidade 10/10",
    }),
    makeStandaloneRecord({
      date: today,
      time: "15:30",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_SECONDARY,
      clientId: "cli-demo-10",
      countsForLoyalty: true,
      tipCents: 1000,
      tipPaymentMethod: "pix",
    }),
    makeStandaloneRecord({
      date: today,
      time: "16:15",
      serviceId: "svc-maquina-barba",
      paymentMethod: "debit_card",
      author: DEMO_ADMIN_USER,
    }),
    makeStandaloneRecord({
      date: today,
      time: "16:40",
      serviceId: "svc-corte-masculino",
      paymentMethod: "cash",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-10",
      canceled: true,
      cancellationReason: "Lançado em duplicidade pelo operador",
    }),

    // --- ONTEM (-1d) ---
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -1),
      time: "09:40",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "pix",
      author: DEMO_ADMIN_USER,
      tipCents: 1000,
      tipPaymentMethod: "pix",
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -1),
      time: "10:30",
      serviceId: "svc-corte-masculino",
      paymentMethod: "credit_card",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-8",
      countsForLoyalty: true,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -1),
      time: "11:50",
      serviceId: "svc-barba",
      paymentMethod: "cash",
      author: DEMO_OPERATOR_SECONDARY,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -1),
      time: "14:20",
      serviceId: "svc-corte-masculino",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_PRIMARY,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -1),
      time: "16:10",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "debit_card",
      author: DEMO_ADMIN_USER,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -1),
      time: "17:40",
      serviceId: "svc-corte-infantil",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_SECONDARY,
      tipCents: 500,
      tipPaymentMethod: "pix",
    }),

    // --- -2d ---
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -2),
      time: "10:00",
      serviceId: "svc-corte-masculino",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-2",
      countsForLoyalty: true,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -2),
      time: "11:15",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "credit_card",
      author: DEMO_ADMIN_USER,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -2),
      time: "15:20",
      serviceId: "svc-barba",
      paymentMethod: "debit_card",
      author: DEMO_OPERATOR_SECONDARY,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -2),
      time: "18:00",
      serviceId: "svc-corte-masculino",
      paymentMethod: "cash",
      author: DEMO_OPERATOR_PRIMARY,
    }),

    // --- -3d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -3),
      time: "11:30",
      pack: packs[2], // Vinícius (3º corte)
      author: DEMO_OPERATOR_PRIMARY,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -3),
      time: "15:10",
      serviceId: "svc-corte-masculino",
      paymentMethod: "pix",
      author: DEMO_ADMIN_USER,
      clientId: "cli-demo-4", // Bruno (9º corte)
      countsForLoyalty: true,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -3),
      time: "16:45",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "credit_card",
      author: DEMO_OPERATOR_SECONDARY,
      tipCents: 1000,
      tipPaymentMethod: "pix",
    }),

    // --- -4d ---
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -4),
      time: "13:20",
      serviceId: "svc-corte-masculino",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_SECONDARY,
      clientId: "cli-demo-6", // Diego
      countsForLoyalty: true,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -4),
      time: "15:00",
      serviceId: "svc-barba",
      paymentMethod: "cash",
      author: DEMO_ADMIN_USER,
    }),

    // --- -5d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -5),
      time: "16:20",
      pack: packs[0], // Gabriel (2º corte)
      author: DEMO_ADMIN_USER,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -5),
      time: "17:30",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-7",
      countsForLoyalty: true,
    }),

    // --- -6d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -6),
      time: "17:45",
      pack: packs[1], // Felipe (4º corte - esgotado)
      author: DEMO_OPERATOR_PRIMARY,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -6),
      time: "18:30",
      serviceId: "svc-corte-masculino",
      paymentMethod: "debit_card",
      author: DEMO_OPERATOR_SECONDARY,
      clientId: "cli-demo-10",
      countsForLoyalty: true,
    }),

    // --- -7d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -7),
      time: "17:15",
      pack: packs[4], // André (1º corte do pacote)
      author: DEMO_ADMIN_USER,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -7),
      time: "18:00",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-4",
      countsForLoyalty: true,
    }),

    // --- -10d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -10),
      time: "11:00",
      pack: packs[2], // Vinícius (2º corte)
      author: DEMO_OPERATOR_SECONDARY,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -10),
      time: "14:30",
      serviceId: "svc-corte-masculino",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-1",
      countsForLoyalty: true,
    }),

    // --- -12d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -12),
      time: "15:15",
      pack: packs[0], // Gabriel (1º corte)
      author: DEMO_OPERATOR_PRIMARY,
      tipCents: 1000,
      tipPaymentMethod: "pix",
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -12),
      time: "16:30",
      serviceId: "svc-corte-masculino",
      paymentMethod: "credit_card",
      author: DEMO_ADMIN_USER,
      clientId: "cli-demo-6",
      countsForLoyalty: true,
    }),

    // --- -14d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -14),
      time: "16:00",
      pack: packs[1], // Felipe (3º corte)
      author: DEMO_OPERATOR_PRIMARY,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -14),
      time: "17:10",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_SECONDARY,
      clientId: "cli-demo-2",
      countsForLoyalty: true,
    }),

    // --- -18d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -18),
      time: "11:40",
      pack: packs[2], // Vinícius (1º corte)
      author: DEMO_OPERATOR_PRIMARY,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -18),
      time: "14:50",
      serviceId: "svc-corte-masculino",
      paymentMethod: "cash",
      author: DEMO_ADMIN_USER,
      clientId: "cli-demo-1",
      countsForLoyalty: true,
    }),

    // --- -21d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -21),
      time: "15:00",
      pack: packs[1], // Felipe (2º corte)
      author: DEMO_OPERATOR_SECONDARY,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -21),
      time: "16:15",
      serviceId: "svc-corte-masculino",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-5",
      countsForLoyalty: true,
    }),

    // --- -25d ---
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -25),
      time: "10:20",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "credit_card",
      author: DEMO_ADMIN_USER,
      clientId: "cli-demo-4",
      countsForLoyalty: true,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -25),
      time: "16:40",
      serviceId: "svc-corte-masculino",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-1",
      countsForLoyalty: true,
    }),

    // --- -28d ---
    makePackRecord({
      date: addDaysToIsoDate(today, -28),
      time: "15:25",
      pack: packs[1], // Felipe (1º corte)
      author: DEMO_ADMIN_USER,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -28),
      time: "17:00",
      serviceId: "svc-corte-masculino",
      paymentMethod: "debit_card",
      author: DEMO_OPERATOR_SECONDARY,
      clientId: "cli-demo-3",
      countsForLoyalty: true,
    }),

    // --- -35d ---
    makeLoyaltyRecord({
      date: addDaysToIsoDate(today, -35),
      time: "11:00",
      clientId: "cli-demo-2", // 1º prêmio anterior do Matheus
      author: DEMO_ADMIN_USER,
    }),
    makeStandaloneRecord({
      date: addDaysToIsoDate(today, -35),
      time: "14:20",
      serviceId: "svc-cabelo-barba",
      paymentMethod: "pix",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-10",
      countsForLoyalty: true,
    }),
  ];

  const expenses: Expense[] = [
    {
      id: "exp-demo-1",
      description: "Energia elétrica da barbearia",
      amountCents: 38900,
      category: "Utilidades",
      paymentMethod: "boleto",
      dueDate: today,
      notes: "Fatura mensal referente ao salão",
      paidAt: null,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -2), "09:10"),
    },
    {
      id: "exp-demo-2",
      description: "Aluguel do ponto comercial",
      amountCents: 240000,
      category: "Estrutura",
      paymentMethod: "pix",
      dueDate: `${currentMonth}-05`,
      notes: "Contrato sala térrea",
      paidAt: `${currentMonth}-05` < today
        ? saoPauloTimestamp(`${currentMonth}-05`, "10:00")
        : null,
      createdAt: saoPauloTimestamp(`${currentMonth}-01`, "08:30"),
    },
    {
      id: "exp-demo-3",
      description: "Lâminas, pomadas e pós-barba",
      amountCents: 46500,
      category: "Insumos",
      paymentMethod: "credit_card",
      dueDate: `${currentMonth}-12`,
      notes: "Reposição mensal de bancada",
      paidAt: `${currentMonth}-12` < today
        ? saoPauloTimestamp(`${currentMonth}-12`, "16:20")
        : null,
      createdAt: saoPauloTimestamp(`${currentMonth}-10`, "14:15"),
    },
    {
      id: "exp-demo-4",
      description: "Internet fibra e sistema de caixa",
      amountCents: 14900,
      category: "Serviços",
      paymentMethod: "debit_card",
      dueDate: `${currentMonth}-18`,
      notes: null,
      paidAt: `${currentMonth}-18` < today
        ? saoPauloTimestamp(`${currentMonth}-18`, "11:10")
        : null,
      createdAt: saoPauloTimestamp(`${currentMonth}-15`, "10:00"),
    },
    {
      id: "exp-demo-5",
      description: "Café, água e toalhas descartáveis",
      amountCents: 12800,
      category: "Atendimento",
      paymentMethod: "cash",
      dueDate: `${currentMonth}-22`,
      notes: "Compra no atacado local",
      paidAt: null,
      createdAt: saoPauloTimestamp(`${currentMonth}-20`, "11:45"),
    },
    {
      id: "exp-demo-6",
      description: "Aluguel do ponto comercial (mês anterior)",
      amountCents: 240000,
      category: "Estrutura",
      paymentMethod: "pix",
      dueDate: `${previousMonth}-05`,
      notes: null,
      paidAt: saoPauloTimestamp(`${previousMonth}-05`, "09:45"),
      createdAt: saoPauloTimestamp(`${previousMonth}-03`, "09:00"),
    },
    {
      id: "exp-demo-7",
      description: "Energia elétrica (mês anterior)",
      amountCents: 36200,
      category: "Utilidades",
      paymentMethod: "boleto",
      dueDate: `${previousMonth}-15`,
      notes: null,
      paidAt: saoPauloTimestamp(`${previousMonth}-15`, "14:00"),
      createdAt: saoPauloTimestamp(`${previousMonth}-12`, "10:20"),
    },
    {
      id: "exp-demo-8",
      description: "Manutenção de máquinas e tesouras",
      amountCents: 21000,
      category: "Equipamentos",
      paymentMethod: "pix",
      dueDate: `${previousMonth}-22`,
      notes: "Afiação e troca de lâmina",
      paidAt: saoPauloTimestamp(`${previousMonth}-22`, "17:15"),
      createdAt: saoPauloTimestamp(`${previousMonth}-21`, "16:30"),
    },
  ];

  return {
    version: 3,
    seedDate: today,
    activeRole: initialRole,
    serviceTypes: DEMO_SERVICE_TYPES,
    packPlans: DEMO_PACK_PLANS,
    products: DEMO_PRODUCTS.map((item) => ({
      ...item,
      createdAt: saoPauloTimestamp(addDaysToIsoDate(today, -45), "09:00"),
      updatedAt: saoPauloTimestamp(addDaysToIsoDate(today, -15), "09:00"),
    })),
    clients,
    packs,
    serviceRecords,
    productSales: buildDemoProductSales(today, clients, authorOf),
    expenses,
    closedSettlements: {},
    nextIds: {
      client: 11,
      pack: 7,
      record: recCounter,
      expense: 9,
      product: 9,
      productSale: 7,
    },
  };
}

function buildDemoProductSales(
  today: string,
  clients: Client[],
  authorResolver: (account: DemoUserAccount) => ServiceRecordAuthor,
): DemoPersistedProductSale[] {
  const catalogById = new Map(DEMO_PRODUCTS.map((item) => [item.id, item]));
  const clientById = new Map(clients.map((item) => [item.id, item]));
  let saleCounter = 1;

  function makeSale(params: {
    date: string;
    time: string;
    productId: string;
    quantity: number;
    paymentMethod: ProductSale["paymentMethod"];
    author: DemoUserAccount;
    clientId?: string;
    notes?: string;
  }): DemoPersistedProductSale {
    const product = catalogById.get(params.productId)!;
    const client = params.clientId
      ? clientById.get(params.clientId)
      : undefined;
    const occurredAt = saoPauloTimestamp(params.date, params.time);
    const category: ProductCategory = product.category;

    return {
      id: `psale-demo-${saleCounter++}`,
      productId: product.id,
      productName: product.name,
      productCategory: category,
      productImageUrl: product.imageUrl,
      clientId: client?.id ?? null,
      clientName: client?.name ?? null,
      quantity: params.quantity,
      unitPriceCents: product.priceCents,
      totalCents: product.priceCents * params.quantity,
      paymentMethod: params.paymentMethod,
      occurredAt,
      notes: params.notes ?? null,
      createdAt: occurredAt,
      createdBy: authorResolver(params.author),
      canceledAt: null,
      cancellationReason: null,
    };
  }

  return [
    makeSale({
      date: today,
      time: "09:40",
      productId: "prod-pomada-matte",
      quantity: 1,
      paymentMethod: "pix",
      author: DEMO_ADMIN_USER,
      clientId: "cli-demo-1",
    }),
    makeSale({
      date: today,
      time: "11:30",
      productId: "prod-cerveja-long",
      quantity: 2,
      paymentMethod: "credit_card",
      author: DEMO_OPERATOR_PRIMARY,
      clientId: "cli-demo-8",
      notes: "Consumo durante o atendimento",
    }),
    makeSale({
      date: addDaysToIsoDate(today, -1),
      time: "16:20",
      productId: "prod-camiseta-classica",
      quantity: 1,
      paymentMethod: "debit_card",
      author: DEMO_ADMIN_USER,
    }),
    makeSale({
      date: addDaysToIsoDate(today, -3),
      time: "15:10",
      productId: "prod-oleo-barba",
      quantity: 1,
      paymentMethod: "cash",
      author: DEMO_OPERATOR_SECONDARY,
    }),
    makeSale({
      date: addDaysToIsoDate(today, -10),
      time: "17:45",
      productId: "prod-relogio-minimal",
      quantity: 1,
      paymentMethod: "credit_card",
      author: DEMO_ADMIN_USER,
      clientId: "cli-demo-3",
    }),
    makeSale({
      date: addDaysToIsoDate(today, -21),
      time: "14:00",
      productId: "prod-agua-mineral",
      quantity: 3,
      paymentMethod: "pix",
      author: DEMO_OPERATOR_PRIMARY,
    }),
  ];
}
