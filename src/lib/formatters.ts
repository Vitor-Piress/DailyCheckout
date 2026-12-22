import type {
  ExpensePaymentMethod,
  PaymentMethod,
  ProductCategory,
} from "../api/types";

export const productCategoryOptions: Array<{
  value: ProductCategory;
  label: string;
}> = [
  { value: "pomade", label: "Pomadas" },
  { value: "beverage", label: "Bebidas / Consumo" },
  { value: "apparel", label: "Camisetas" },
  { value: "watch", label: "Relógios" },
  { value: "other", label: "Outros" },
];

export function productCategoryLabel(category: ProductCategory): string {
  return (
    productCategoryOptions.find((option) => option.value === category)?.label ??
    category
  );
}

export const paymentOptions: Array<{ value: PaymentMethod; label: string }> = [
  { value: "cash", label: "Dinheiro" },
  { value: "pix", label: "Pix" },
  { value: "credit_card", label: "Cartão de crédito" },
  { value: "debit_card", label: "Cartão de débito" },
  { value: "other", label: "Outro" },
];

export const expensePaymentOptions: Array<{
  value: ExpensePaymentMethod;
  label: string;
}> = [
  { value: "cash", label: "Dinheiro" },
  { value: "pix", label: "Pix" },
  { value: "credit_card", label: "Cartão de crédito" },
  { value: "debit_card", label: "Cartão de débito" },
  { value: "boleto", label: "Boleto" },
  { value: "other", label: "Outro" },
];

export const periodOptions = [
  { value: "week", label: "Semanal" },
  { value: "month", label: "Mensal" },
  { value: "quarter", label: "Trimestral" },
  { value: "semester", label: "Semestral" },
  { value: "year", label: "Anual" },
] as const;

export function addDaysToIsoDate(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));
  return value.toISOString().slice(0, 10);
}

export function formatIsoDate(date: string): string {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) {
    return date;
  }
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(year, month - 1, day, 12, 0, 0));
}

export const monthOptions = [
  { value: "01", label: "Janeiro" },
  { value: "02", label: "Fevereiro" },
  { value: "03", label: "Março" },
  { value: "04", label: "Abril" },
  { value: "05", label: "Maio" },
  { value: "06", label: "Junho" },
  { value: "07", label: "Julho" },
  { value: "08", label: "Agosto" },
  { value: "09", label: "Setembro" },
  { value: "10", label: "Outubro" },
  { value: "11", label: "Novembro" },
  { value: "12", label: "Dezembro" },
] as const;

export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function parseAtmCurrencyInput(
  rawValue: string,
  maxDigits = 7,
): number {
  const digits = rawValue
    .replace(/\D/g, "")
    .replace(/^0+/, "")
    .slice(0, maxDigits);
  return digits ? Number.parseInt(digits, 10) : 0;
}

export function getToday(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

export function getCurrentMonth(): string {
  return getToday().slice(0, 7);
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(date));
}

export function paymentMethodLabel(
  paymentMethod: PaymentMethod | ExpensePaymentMethod,
): string {
  return (
    expensePaymentOptions.find((option) => option.value === paymentMethod)
      ?.label ?? paymentMethod
  );
}

export function formatPhone(rawPhone: string | null | undefined): string {
  if (!rawPhone) return "";
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return rawPhone;
}

export function maskPhoneInput(rawValue: string): string {
  const digits = rawValue.replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function formatCpf(rawCpf: string | null | undefined): string {
  if (!rawCpf) return "";
  const digits = rawCpf.replace(/\D/g, "");
  if (digits.length === 11) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  }
  return rawCpf;
}

export function maskCpfInput(rawValue: string): string {
  const digits = rawValue.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) {
    return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  }
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
}

export function formatDateTimeSaoPaulo(isoString: string): string {
  try {
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) {
      return isoString;
    }
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).format(parsed);
  } catch {
    return isoString;
  }
}

export function formatDayMonthSaoPaulo(
  isoString: string | null | undefined,
): string {
  if (!isoString) {
    return "Nunca";
  }
  try {
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) {
      return "—";
    }
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).format(parsed);
  } catch {
    return "—";
  }
}

export function getCurrentSaoPauloDateTime(): {
  shortDate: string;
  fullDate: string;
  time: string;
  weekday: string;
  shortWeekday: string;
} {
  const now = new Date();
  const weekday = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    timeZone: "America/Sao_Paulo",
  }).format(now);
  return {
    shortDate: new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).format(now),
    fullDate: new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "America/Sao_Paulo",
    }).format(now),
    time: new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).format(now),
    weekday,
    shortWeekday: weekday.replace(/-feira$/i, ""),
  };
}
