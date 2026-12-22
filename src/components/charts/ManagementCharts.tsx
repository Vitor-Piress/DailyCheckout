import { m } from "motion/react";
import { useId, type ReactNode } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "../../lib/formatters";
import { useMotionPreference } from "../../ui/motion";
import { MoneyValue, useManagementPrivacy } from "../../ui/privacy";

function formatCompactAxisBRL(cents: number): string {
  const reais = cents / 100;
  if (Math.abs(reais) >= 1_000_000) {
    return `R$ ${(reais / 1_000_000).toFixed(1).replace(".", ",")}M`;
  }
  if (Math.abs(reais) >= 1_000) {
    return `R$ ${(reais / 1_000).toFixed(reais >= 10_000 ? 0 : 1).replace(".", ",")}k`;
  }
  return `R$ ${reais.toFixed(0)}`;
}

export type TrendPoint = {
  label: string;
  fullLabel: string;
  primaryCents: number;
  secondaryCents?: number;
  totalCents?: number;
};

type TrendTooltipEntry = {
  payload?: TrendPoint;
};

function TrendTooltip({
  active,
  payload,
  primaryLabel,
  secondaryLabel,
}: {
  active?: boolean;
  payload?: readonly TrendTooltipEntry[];
  primaryLabel: string;
  secondaryLabel?: string;
}) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  const hasSecondary =
    typeof item.secondaryCents === "number" && Boolean(secondaryLabel);
  const total =
    typeof item.totalCents === "number"
      ? item.totalCents
      : item.primaryCents + (item.secondaryCents ?? 0);

  return (
    <div className="rounded-xl border border-[var(--dc-brand-border)] bg-[var(--dc-surface)] px-3 py-2 text-xs shadow-lg">
      <p className="m-0 font-semibold text-[var(--dc-text-muted)]">
        {item.fullLabel}
      </p>
      <p className="m-0 mt-1 font-bold tabular-nums text-[var(--dc-brand-text)]">
        {primaryLabel}: <MoneyValue>{formatCurrency(item.primaryCents)}</MoneyValue>
      </p>
      {hasSecondary && (
        <p className="m-0 mt-0.5 font-semibold tabular-nums text-[var(--dc-warn)]">
          {secondaryLabel}:{" "}
          <MoneyValue>{formatCurrency(item.secondaryCents ?? 0)}</MoneyValue>
        </p>
      )}
      {hasSecondary && (
        <p className="m-0 mt-1 border-t border-[var(--dc-border)] pt-1 font-bold tabular-nums text-[var(--dc-text)]">
          Total: <MoneyValue>{formatCurrency(total)}</MoneyValue>
        </p>
      )}
    </div>
  );
}

export function FinancialTrendChart({
  data,
  primaryLabel,
  secondaryLabel,
  mode = "area",
  heightClass = "h-52",
  ariaLabel,
}: {
  data: TrendPoint[];
  primaryLabel: string;
  secondaryLabel?: string;
  mode?: "area" | "bar";
  heightClass?: string;
  ariaLabel: string;
}) {
  const { animationsEnabled } = useMotionPreference();
  const { hideMonetaryValues } = useManagementPrivacy();
  const gradientId = useId().replace(/:/g, "");
  const hasSecondary =
    Boolean(secondaryLabel) &&
    data.some((point) => typeof point.secondaryCents === "number");

  if (data.length === 0) {
    return (
      <p className="m-0 rounded-xl border border-dashed border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] px-4 py-6 text-center text-xs text-[var(--dc-text-muted)]">
        Sem dados suficientes para exibir o gráfico neste período.
      </p>
    );
  }

  return (
    <div aria-label={ariaLabel} className={`${heightClass} w-full min-w-0`} role="img">
      <ResponsiveContainer height="100%" width="100%">
        {mode === "bar" ? (
          <BarChart
            data={data}
            margin={{ top: 8, right: 8, left: -6, bottom: 0 }}
          >
            <CartesianGrid
              stroke="var(--dc-chart-grid)"
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              axisLine={false}
              dataKey="label"
              minTickGap={16}
              tick={{ fill: "var(--dc-text-muted)", fontSize: 12 }}
              tickLine={false}
            />
            <YAxis
              axisLine={false}
              tick={{ fill: "var(--dc-text-muted)", fontSize: 12 }}
              tickFormatter={
                hideMonetaryValues ? () => "R$ •••" : formatCompactAxisBRL
              }
              tickLine={false}
              width={62}
            />
            <Tooltip
              content={
                <TrendTooltip
                  primaryLabel={primaryLabel}
                  secondaryLabel={secondaryLabel}
                />
              }
              cursor={{ fill: "var(--dc-brand-soft)", opacity: 0.45 }}
            />
            <Bar
              animationDuration={650}
              animationEasing="ease-out"
              dataKey="primaryCents"
              fill="var(--dc-chart-revenue)"
              isAnimationActive={animationsEnabled}
              maxBarSize={28}
              radius={[5, 5, 0, 0]}
            />
            {hasSecondary && (
              <Bar
                animationBegin={90}
                animationDuration={650}
                animationEasing="ease-out"
                dataKey="secondaryCents"
                fill="var(--dc-chart-tip)"
                isAnimationActive={animationsEnabled}
                maxBarSize={28}
                radius={[5, 5, 0, 0]}
              />
            )}
          </BarChart>
        ) : (
          <AreaChart
            data={data}
            margin={{ top: 8, right: 8, left: -6, bottom: 0 }}
          >
            <defs>
              <linearGradient
                id={`grad-primary-${gradientId}`}
                x1="0"
                x2="0"
                y1="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="var(--dc-chart-revenue)"
                  stopOpacity={0.28}
                />
                <stop
                  offset="100%"
                  stopColor="var(--dc-chart-revenue)"
                  stopOpacity={0.02}
                />
              </linearGradient>
              <linearGradient
                id={`grad-secondary-${gradientId}`}
                x1="0"
                x2="0"
                y1="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="var(--dc-chart-tip)"
                  stopOpacity={0.22}
                />
                <stop
                  offset="100%"
                  stopColor="var(--dc-chart-tip)"
                  stopOpacity={0.01}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="var(--dc-chart-grid)"
              strokeDasharray="3 3"
              vertical={false}
            />
            <XAxis
              axisLine={false}
              dataKey="label"
              minTickGap={20}
              tick={{ fill: "var(--dc-text-muted)", fontSize: 12 }}
              tickLine={false}
            />
            <YAxis
              axisLine={false}
              tick={{ fill: "var(--dc-text-muted)", fontSize: 12 }}
              tickFormatter={
                hideMonetaryValues ? () => "R$ •••" : formatCompactAxisBRL
              }
              tickLine={false}
              width={62}
            />
            <Tooltip
              content={
                <TrendTooltip
                  primaryLabel={primaryLabel}
                  secondaryLabel={secondaryLabel}
                />
              }
            />
            {hasSecondary && (
              <Area
                activeDot={{
                  fill: "var(--dc-chart-tip)",
                  r: 4,
                  stroke: "var(--dc-surface)",
                  strokeWidth: 2,
                }}
                animationBegin={110}
                animationDuration={700}
                animationEasing="ease-out"
                dataKey="secondaryCents"
                fill={`url(#grad-secondary-${gradientId})`}
                isAnimationActive={animationsEnabled}
                stroke="var(--dc-chart-tip)"
                strokeWidth={2}
                type="monotone"
              />
            )}
            <Area
              activeDot={{
                fill: "var(--dc-chart-revenue)",
                r: 5,
                stroke: "var(--dc-surface)",
                strokeWidth: 2,
              }}
              animationDuration={650}
              animationEasing="ease-out"
              dataKey="primaryCents"
              fill={`url(#grad-primary-${gradientId})`}
              isAnimationActive={animationsEnabled}
              stroke="var(--dc-chart-revenue)"
              strokeWidth={2.5}
              type="monotone"
            />
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

export type DonutSlice = {
  key: string;
  label: string;
  valueCents: number;
  color: string;
  detail?: string;
};

type DonutTooltipEntry = {
  payload?: DonutSlice & { pct: number };
};

function DonutTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: readonly DonutTooltipEntry[];
}) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="rounded-xl border border-[var(--dc-brand-border)] bg-[var(--dc-surface)] px-3 py-2 text-xs shadow-lg">
      <p className="m-0 font-bold text-[var(--dc-text)]">{item.label}</p>
      <p className="m-0 mt-0.5 tabular-nums text-[var(--dc-text-secondary)]">
        <MoneyValue>{formatCurrency(item.valueCents)}</MoneyValue> (
        {item.pct.toFixed(1).replace(".", ",")}%)
      </p>
    </div>
  );
}

export function DistributionDonutChart({
  slices,
  centerLabel,
  centerValue,
  emptyMessage = "Sem valores registrados neste período.",
}: {
  slices: DonutSlice[];
  centerLabel: string;
  centerValue: string;
  emptyMessage?: string;
}) {
  const { animationsEnabled } = useMotionPreference();
  const positiveSlices = slices.filter((slice) => slice.valueCents > 0);
  const total = positiveSlices.reduce((sum, slice) => sum + slice.valueCents, 0);

  if (positiveSlices.length === 0 || total <= 0) {
    return (
      <p className="m-0 rounded-xl border border-dashed border-[var(--dc-border-strong)] bg-[var(--dc-surface-muted)] px-4 py-6 text-center text-xs text-[var(--dc-text-muted)]">
        {emptyMessage}
      </p>
    );
  }

  const chartData = positiveSlices.map((slice) => ({
    ...slice,
    pct: (slice.valueCents / total) * 100,
  }));

  return (
    <div className="grid min-w-0 items-center gap-4 sm:grid-cols-[156px_minmax(0,1fr)]">
      <div className="relative mx-auto h-[156px] w-[156px] shrink-0">
        <ResponsiveContainer height="100%" width="100%">
          <PieChart>
            <Pie
              animationDuration={650}
              animationEasing="ease-out"
              cornerRadius={5}
              data={chartData}
              dataKey="valueCents"
              innerRadius="62%"
              isAnimationActive={animationsEnabled}
              nameKey="label"
              outerRadius="88%"
              paddingAngle={3}
              stroke="none"
            >
              {chartData.map((entry) => (
                <Cell fill={entry.color} key={entry.key} />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-semibold text-[var(--dc-text-muted)]">
            {centerLabel}
          </span>
          <strong className="mt-0.5 max-w-[92px] truncate text-xs font-extrabold tabular-nums text-[var(--dc-text)]">
            <MoneyValue>{centerValue}</MoneyValue>
          </strong>
        </div>
      </div>

      <ul className="m-0 grid min-w-0 list-none gap-2.5 p-0 text-xs">
        {chartData.map((item, idx) => (
          <li className="grid min-w-0 gap-1" key={item.key}>
            <div className="flex min-w-0 items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 font-semibold text-[var(--dc-text)]">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="shrink-0 whitespace-nowrap font-bold tabular-nums text-[var(--dc-text)]">
                <MoneyValue>{formatCurrency(item.valueCents)}</MoneyValue>{" "}
                <span className="font-medium text-[var(--dc-text-muted)]">
                  {Math.round(item.pct)}%
                </span>
              </span>
            </div>
            {item.detail && (
              <span className="truncate text-[11px] text-[var(--dc-text-muted)]">
                {item.detail}
              </span>
            )}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--dc-border)]">
              <m.div
                animate={{ scaleX: 1 }}
                className="h-full origin-left rounded-full"
                initial={animationsEnabled ? { scaleX: 0 } : { scaleX: 1 }}
                style={{
                  width: `${Math.max(3, item.pct)}%`,
                  backgroundColor: item.color,
                }}
                transition={
                  animationsEnabled
                    ? { duration: 0.55, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }
                    : { duration: 0 }
                }
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RankedBarList({
  items,
  barColor = "var(--dc-chart-revenue)",
  emptyMessage,
}: {
  items: Array<{
    id: string;
    label: string;
    detail: ReactNode;
    valueCents: number;
    sharePct: number;
  }>;
  barColor?: string;
  emptyMessage: string;
}) {
  const { animationsEnabled } = useMotionPreference();

  if (items.length === 0) {
    return (
      <p className="m-0 text-xs text-[var(--dc-text-muted)]">{emptyMessage}</p>
    );
  }

  return (
    <ul className="m-0 grid min-w-0 list-none gap-3 p-0 text-xs">
      {items.map((item, idx) => (
        <li className="grid min-w-0 gap-1" key={item.id}>
          <div className="flex min-w-0 items-baseline justify-between gap-2">
            <div className="min-w-0">
              <strong className="break-words text-sm text-[var(--dc-text)]">
                {item.label}
              </strong>
              <span className="ml-1.5 text-xs text-[var(--dc-text-muted)]">
                {item.detail}
              </span>
            </div>
            <strong className="shrink-0 whitespace-nowrap text-sm font-bold tabular-nums text-[var(--dc-brand-text)]">
              <MoneyValue>{formatCurrency(item.valueCents)}</MoneyValue>
            </strong>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--dc-border)]">
            <m.div
              animate={{ scaleX: 1 }}
              className="h-full origin-left rounded-full"
              initial={animationsEnabled ? { scaleX: 0 } : { scaleX: 1 }}
              style={{
                width: `${Math.max(4, Math.min(100, item.sharePct))}%`,
                backgroundColor: barColor,
              }}
              transition={
                animationsEnabled
                  ? { duration: 0.5, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }
                  : { duration: 0 }
              }
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
