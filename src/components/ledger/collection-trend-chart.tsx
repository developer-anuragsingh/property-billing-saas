"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { m, useReducedMotion } from "motion/react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  LineChart as LineIcon,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import {
  CORBEL_BACK,
  CORBEL_EXPO,
  CorbelGauge,
  CorbelLand,
  CorbelSegmented,
} from "@/components/ui/corbel-primitives";
import { InfoHint } from "@/components/ui/tooltip";
import {
  calculateDashboardMetrics,
  getInvoiceElectricityAmount,
} from "@/lib/billing-math";
import { cn } from "@/lib/utils";
import type { Invoice } from "@/types/billing";

interface CollectionTrendChartProps {
  groupedMonths: Array<{ billingMonth: string; invoices: Invoice[] }>;
}

type ChartType = "lens" | "bar" | "line" | "area";

interface ChartPoint {
  billingMonth: string;
  label: string;
  Expected: number;
  Collected: number;
  Outstanding: number;
  pct: number;
  pctLabel: string;
  rate: number;
}

const emptySubscribe = () => () => {};

function shortMonthLabel(billingMonth: string): string {
  const [y, m] = billingMonth.split("-").map(Number);
  if (!y || !m) return billingMonth;
  const date = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

function formatCompactINR(val: number): string {
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${Math.round(val / 1000)}k`;
  return `₹${Math.round(val)}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: ChartPoint;
  }>;
  label?: string;
}

function RevenueTooltip({ active, payload, label }: CustomTooltipProps) {
  const { maskINR } = usePrivacy();
  const meta = payload?.[0]?.payload;
  if (!active || !meta) return null;

  return (
    <div className="cb-tip rounded-xl px-3 py-2.5 text-xs space-y-1.5 min-w-[185px]">
      <div className="font-bold flex items-center justify-between gap-4 border-b border-white/15 pb-1">
        <span>{label}</span>
        <span className="is-up font-mono">{meta.pct}% cleared</span>
      </div>

      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="opacity-70">Expected</span>
          <span className="font-mono font-semibold">
            {maskINR(meta.Expected)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="opacity-70">Collected</span>
          <span className="font-mono font-semibold is-up">
            {maskINR(meta.Collected)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="opacity-70">Outstanding</span>
          <span className="font-mono font-semibold is-down">
            {maskINR(meta.Outstanding)}
          </span>
        </div>
      </div>

      {meta.rate > 0 && (
        <div className="border-t border-white/15 pt-1 text-[11px] opacity-80 flex justify-between gap-4 tabular-nums">
          <span>Effective Rate</span>
          <span className="font-mono font-medium">
            {maskINR(meta.rate, 2)}/kWh
          </span>
        </div>
      )}
    </div>
  );
}

interface PairPctLabelProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  value?: number | string | boolean | null;
}

function PairPctLabel({ x, y, width, value }: PairPctLabelProps) {
  const nx = Number(x);
  const ny = Number(y);
  const nw = Number(width);
  if (
    !Number.isFinite(nx) ||
    !Number.isFinite(ny) ||
    !Number.isFinite(nw) ||
    value === undefined ||
    value === null ||
    value === false
  ) {
    return null;
  }
  const centerX = nx + nw + 3;
  return (
    <text
      x={centerX}
      y={ny - 7}
      textAnchor="middle"
      fill="var(--cb-text)"
      fontSize={11}
      fontWeight={600}
    >
      {value}
    </text>
  );
}

/** Corbel Travelling-Lens bar view driven by real billing cycles. */
function TravellingLensBars({
  points,
  maskINR,
  maskCompactINR,
}: {
  points: ChartPoint[];
  maskINR: (n: number, decimals?: number) => string;
  maskCompactINR: (s: string) => string;
}) {
  const count = points.length;
  const lastIdx = Math.max(0, count - 1);
  const [pinned, setPinned] = useState(lastIdx);
  const [shown, setShown] = useState(lastIdx);
  const [capKey, setCapKey] = useState(0);
  const [entered, setEntered] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion();

  useEffect(() => {
    const t = window.setTimeout(() => setEntered(true), reduce ? 0 : 900);
    return () => window.clearTimeout(t);
  }, [reduce]);

  const safePinned = Math.min(pinned, lastIdx);
  const safeShown = Math.min(shown, lastIdx);
  const activePt = points[safeShown] ?? points[lastIdx];

  const rawTop = Math.max(
    1,
    ...points.map((p) => Math.max(p.Expected, p.Collected))
  );
  const axisMax = Math.ceil((rawTop * 1.12) / 1000) * 1000 || 1000;
  const avgCollected =
    points.reduce((sum, p) => sum + p.Collected, 0) / Math.max(1, count);

  const chartH = 224;
  const fillPct = (val: number) =>
    (1 - Math.min(1, Math.max(0, val) / axisMax)) * 100;
  const barTop = (chartH * fillPct(activePt.Collected)) / 100;
  const tipY = Math.max(-8, barTop - 102);

  const nearest = (clientX: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width) return safeShown;
    return Math.max(
      0,
      Math.min(lastIdx, Math.floor(((clientX - box.left) / box.width) * count))
    );
  };

  const onKey = (i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const n =
      e.key === "ArrowRight"
        ? i + 1
        : e.key === "ArrowLeft"
          ? i - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? lastIdx
              : -1;
    if (n < 0 || n > lastIdx) return;
    e.preventDefault();
    setPinned(n);
    setShown(n);
    btns.current[n]?.focus();
  };

  const glide = entered
    ? { duration: 0.45, ease: CORBEL_EXPO }
    : { duration: 0.65, ease: CORBEL_EXPO, delay: 0.6 };

  return (
    <div className="relative pb-7 pt-2">
      <div className="relative h-[224px]">
        {/* Y-axis dashed lines */}
        <div
          className="absolute inset-0 flex flex-col justify-between"
          aria-hidden="true"
        >
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="relative h-0 pl-12">
              <m.i
                className="block origin-left border-t border-dashed border-[var(--cb-line-2)]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: 0.85,
                  ease: CORBEL_EXPO,
                  delay: 0.15 + i * 0.05,
                }}
              />
              <span className="cb-faint absolute left-0 -top-2 w-10 text-right text-[11px] tabular-nums">
                {maskCompactINR(formatCompactINR(axisMax * (1 - i / 4)))}
              </span>
            </div>
          ))}
        </div>

        {/* Average collected dashed marker */}
        <m.div
          className="pointer-events-none absolute left-12 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-[var(--cb-c4)]"
          initial={{ opacity: 0, y: chartH }}
          animate={{ opacity: 1, y: chartH * (1 - avgCollected / axisMax) }}
          transition={{
            duration: 0.85,
            ease: CORBEL_EXPO,
            delay: entered ? 0.1 : 0.65,
          }}
          aria-hidden="true"
        >
          <span className="absolute -top-[21px] right-0 rounded-md bg-[var(--cb-sea-soft)] px-[7px] py-px text-[11px] font-semibold text-[var(--cb-sea)] tabular-nums">
            avg {maskCompactINR(formatCompactINR(avgCollected))}
          </span>
        </m.div>

        {/* Columns + Gliding Lens */}
        <div
          ref={colsRef}
          role="group"
          aria-label="Monthly billing cycles. Hover or use arrow keys to inspect each cycle."
          style={{
            gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
          }}
          className="absolute inset-y-0 left-12 right-0 grid"
          onPointerMove={(e) => {
            if (e.pointerType === "mouse") {
              const idx = nearest(e.clientX);
              if (idx !== safeShown) setShown(idx);
            }
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setShown(safePinned);
          }}
          onClick={(e) => {
            const idx = nearest(e.clientX);
            setPinned(idx);
            setShown(idx);
            setCapKey((k) => k + 1);
          }}
        >
          {/* Gliding Collected Lens */}
          <m.div
            className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
            style={{ width: `calc(100% / ${count})` }}
            initial={{ x: "0%", opacity: 0 }}
            animate={{ x: `${safeShown * 100}%`, opacity: 1 }}
            transition={{
              x: glide,
              opacity: { duration: 0.25, delay: entered ? 0 : 0.6 },
            }}
            aria-hidden="true"
          >
            <span className="relative h-full w-[min(32px,62%)] overflow-hidden rounded-full">
              <m.span
                className="cb-lens absolute inset-0 rounded-full"
                initial={{ y: "100%" }}
                animate={{ y: `${fillPct(activePt.Collected)}%` }}
                transition={
                  entered
                    ? { duration: 0.48, ease: CORBEL_EXPO }
                    : { duration: 0.7, ease: CORBEL_EXPO, delay: 0.65 }
                }
              >
                <m.span
                  key={capKey}
                  className="absolute left-1/2 top-[7px] -ml-[5px] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,0.3)]"
                  initial={{ scale: capKey ? 1.8 : 1 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.5, ease: CORBEL_BACK }}
                />
              </m.span>
            </span>
          </m.div>

          {points.map((pt, i) => (
            <button
              key={pt.billingMonth}
              ref={(el) => {
                btns.current[i] = el;
              }}
              type="button"
              tabIndex={i === safePinned ? 0 : -1}
              aria-label={`${pt.label}: Collected ${maskINR(pt.Collected)} of ${maskINR(pt.Expected)} (${pt.pct}%)`}
              onFocus={() => setShown(i)}
              onBlur={() => setShown(safePinned)}
              onKeyDown={onKey(i)}
              className="group relative flex h-full justify-center rounded-[10px] focus-visible:outline-offset-[-2px] cursor-pointer"
            >
              {/* Expected Target Hatched Backdrop */}
              <span className="relative h-full w-[min(32px,62%)] overflow-hidden rounded-full">
                <m.span
                  className="cb-hatch absolute inset-0 rounded-full"
                  initial={{ y: "100%" }}
                  animate={{ y: `${fillPct(pt.Expected)}%` }}
                  transition={{
                    duration: entered ? 0.6 : 0.9,
                    ease: CORBEL_EXPO,
                    delay: (entered ? 0.03 : 0.25) + i * 0.04,
                  }}
                />
              </span>
              <span
                className={cn(
                  "absolute -bottom-[24px] text-[11px] transition-colors whitespace-nowrap",
                  i === safeShown
                    ? "font-semibold text-[var(--cb-text)]"
                    : "cb-faint"
                )}
              >
                {pt.label}
              </span>
            </button>
          ))}

          {/* Gliding Floating Dark Tooltip */}
          <m.div
            className="pointer-events-none absolute left-0 top-0 z-[3]"
            style={{ width: `calc(100% / ${count})` }}
            initial={{ x: "0%", y: tipY, opacity: 0, scale: 0.92 }}
            animate={{
              x: `${safeShown * 100}%`,
              y: tipY,
              opacity: 1,
              scale: 1,
            }}
            transition={{
              x: glide,
              y: glide,
              opacity: { duration: 0.3, delay: entered ? 0 : 0.85 },
              scale: { duration: 0.4, ease: CORBEL_BACK },
            }}
            aria-hidden="true"
          >
            <m.div
              className="cb-tip absolute left-1/2 top-0 min-w-[175px] rounded-xl px-3 py-2.5 text-xs"
              initial={false}
              animate={{
                x: `-${count <= 1 ? 50 : 12 + (safeShown / Math.max(1, count - 1)) * 76}%`,
              }}
              transition={glide}
            >
              <p className="mb-1.5 flex items-center justify-between gap-2 font-semibold">
                <span>{activePt.label}</span>
                <span className="is-up font-mono text-[11px]">
                  {activePt.pct}%
                </span>
              </p>
              <dl className="m-0 grid gap-1 tabular-nums">
                <div className="flex justify-between gap-4">
                  <dt className="opacity-70">Expected</dt>
                  <dd className="m-0 font-semibold">
                    {maskINR(activePt.Expected)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="opacity-70">Collected</dt>
                  <dd className="m-0 font-semibold is-up">
                    {maskINR(activePt.Collected)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="opacity-70">Pending</dt>
                  <dd className="m-0 font-semibold is-down">
                    {maskINR(activePt.Outstanding)}
                  </dd>
                </div>
              </dl>
            </m.div>
          </m.div>
        </div>
      </div>
    </div>
  );
}

export function CollectionTrendChart({
  groupedMonths,
}: CollectionTrendChartProps) {
  const { hideAmounts, maskINR, maskCompactINR } = usePrivacy();
  const [chartType, setChartType] = useState<ChartType>("lens");
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (groupedMonths.length === 0) return null;

  const recentMonths = [...groupedMonths].slice(0, 8).reverse();
  const points: ChartPoint[] = recentMonths.map(({ billingMonth, invoices }) => {
    const metrics = calculateDashboardMetrics(invoices);
    const pct =
      metrics.expectedRevenue > 0
        ? Math.round((metrics.collected / metrics.expectedRevenue) * 100)
        : 0;
    const rate = invoices[0]?.perUnitRate ?? 0;
    return {
      billingMonth,
      label: shortMonthLabel(billingMonth),
      Expected: metrics.expectedRevenue,
      Collected: metrics.collected,
      Outstanding: metrics.outstanding,
      pct,
      pctLabel: `${pct}%`,
      rate: Number(rate.toFixed(2)),
    };
  });

  const latestGroup = groupedMonths[0];
  const latestInvoices = latestGroup.invoices;
  const latestMetrics = calculateDashboardMetrics(latestInvoices);
  const latestScore =
    latestMetrics.expectedRevenue > 0
      ? Math.round((latestMetrics.collected / latestMetrics.expectedRevenue) * 100)
      : 0;

  const prevGroup = groupedMonths[1];
  const prevMetrics = prevGroup
    ? calculateDashboardMetrics(prevGroup.invoices)
    : null;
  const prevScore =
    prevMetrics && prevMetrics.expectedRevenue > 0
      ? Math.round((prevMetrics.collected / prevMetrics.expectedRevenue) * 100)
      : latestScore;
  const scoreDelta = latestScore - prevScore;

  const latestRate = latestInvoices[0]?.perUnitRate ?? 0;

  let rentSum = 0;
  let elecSum = 0;
  let maintSum = 0;
  let topConsumer: Invoice | null = null;

  for (const inv of latestInvoices) {
    rentSum += inv.rentAmount;
    elecSum += getInvoiceElectricityAmount(inv);
    maintSum += inv.maintenance;
    if (!topConsumer || inv.unitsConsumed > topConsumer.unitsConsumed) {
      topConsumer = inv;
    }
  }

  const mixTotalRaw = rentSum + elecSum + maintSum;
  const mixDenom = Math.max(1, mixTotalRaw);
  const rentPct = Math.round((rentSum / mixDenom) * 100);
  const elecPct = Math.round((elecSum / mixDenom) * 100);
  const maintPct = Math.max(0, 100 - rentPct - elecPct);

  const formatRateAxis = (v: number) =>
    hideAmounts ? "••" : `₹${Number(v).toFixed(1)}`;

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Left: Ocean Collection Score Card + Revenue Mix */}
      <CorbelLand
        i={0}
        label="Collection performance"
        className="cb-ocean lg:col-span-4 flex flex-col justify-between gap-4 p-5"
      >
        <div className="space-y-2">
          <header className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
              Collection Score
              <InfoHint text="Share of billed rent, electricity, and maintenance settled in the latest cycle." />
            </h2>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums">
              {shortMonthLabel(latestGroup.billingMonth)}
            </span>
          </header>

          <CorbelGauge
            score={latestScore}
            scoreDelta={scoreDelta}
            unitLabel="cycle cleared"
          />
        </div>

        <div className="space-y-3 border-t border-[var(--cb-line)] pt-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="cb-muted">Revenue Split</span>
            <span className="font-mono font-semibold tabular-nums">
              {maskINR(mixTotalRaw)}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden flex gap-0.5">
            {rentPct > 0 && (
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${rentPct}%`,
                  backgroundColor: "var(--cb-c1)",
                }}
              />
            )}
            {elecPct > 0 && (
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${elecPct}%`,
                  backgroundColor: "var(--cb-c2)",
                }}
              />
            )}
            {maintPct > 0 && (
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${maintPct}%`,
                  backgroundColor: "var(--cb-c4)",
                }}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] cb-muted tabular-nums">
            <span>Rent {rentPct}%</span>
            <span>Elec {elecPct}%</span>
            <span>Maint {maintPct}%</span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Zap size={13} className="shrink-0" aria-hidden="true" />
              <span className="truncate font-medium">
                {topConsumer
                  ? `#${topConsumer.shop} ${topConsumer.businessName}`
                  : "Effective Tariff"}
              </span>
            </span>
            <span className="font-mono font-semibold shrink-0 tabular-nums">
              {topConsumer
                ? `${topConsumer.unitsConsumed} kWh · ${maskINR(latestRate, 2)}/u`
                : `${maskINR(latestRate, 2)}/kWh`}
            </span>
          </div>
        </div>
      </CorbelLand>

      {/* Right: Travelling-Lens / Bar / Line / Area Chart Card */}
      <CorbelLand
        i={1}
        label="Monthly collection trend"
        className="cb-pane lg:col-span-8 p-5 flex flex-col justify-between"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
                <span>
                  {chartType === "lens"
                    ? "Monthly Collection Lens"
                    : chartType === "bar"
                      ? "Monthly Target vs Collected"
                      : chartType === "line"
                        ? "Expected vs Collected Trend"
                        : "Cashflow Velocity & Tariff"}
                </span>
                <InfoHint text="Switch between the interactive Lens bar chart and Recharts Bar, Line, or Area views." />
              </h2>
              <p className="cb-faint text-xs">
                {points.length === 1
                  ? "1 billing cycle recorded • Multi-cycle comparison grows from cycle 2+"
                  : `Last ${points.length} billing cycles • Hover or arrow-key bars to inspect`}
              </p>
            </div>
          </div>

          <CorbelSegmented<ChartType>
            small
            tabs
            label="Chart view"
            value={chartType}
            onChange={setChartType}
            items={[
              {
                id: "lens",
                label: "Lens",
                icon: <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
              },
              {
                id: "bar",
                label: "Bar",
                icon: <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
              },
              {
                id: "line",
                label: "Line",
                icon: <LineIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
              },
              {
                id: "area",
                label: "Area",
                icon: <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
              },
            ]}
          />
        </div>

        {chartType === "lens" ? (
          <TravellingLensBars
            points={points}
            maskINR={maskINR}
            maskCompactINR={maskCompactINR}
          />
        ) : (
          <div className="h-64 xl:h-72 w-full">
            {!mounted ? (
              <div className="h-full w-full rounded-xl bg-[var(--cb-well)] animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartType === "bar" ? (
                  <BarChart
                    data={points}
                    barGap={6}
                    barCategoryGap="24%"
                    margin={{ top: 24, right: 12, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="optDPillCollected"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="var(--cb-c3)"
                          stopOpacity={1}
                        />
                        <stop
                          offset="100%"
                          stopColor="var(--cb-c3)"
                          stopOpacity={0.82}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--cb-line)"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "var(--cb-faint)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) =>
                        maskCompactINR(formatCompactINR(v))
                      }
                      tick={{ fontSize: 11, fill: "var(--cb-faint)" }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--cb-well)", opacity: 0.45 }}
                      content={<RevenueTooltip />}
                    />
                    <Bar
                      dataKey="Expected"
                      barSize={14}
                      fill="var(--cb-c1)"
                      fillOpacity={0.35}
                      radius={[7, 7, 4, 4]}
                    >
                      <LabelList
                        dataKey="pctLabel"
                        position="top"
                        content={(labelProps) => (
                          <PairPctLabel
                            x={labelProps.x}
                            y={labelProps.y}
                            width={labelProps.width}
                            value={labelProps.value}
                          />
                        )}
                      />
                    </Bar>
                    <Bar
                      dataKey="Collected"
                      barSize={14}
                      fill="url(#optDPillCollected)"
                      radius={[7, 7, 4, 4]}
                    />
                  </BarChart>
                ) : chartType === "line" ? (
                  <ComposedChart
                    data={points}
                    margin={{ top: 10, right: 10, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--cb-line)"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "var(--cb-faint)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="revenue"
                      tickFormatter={(v) =>
                        maskCompactINR(formatCompactINR(v))
                      }
                      tick={{ fontSize: 11, fill: "var(--cb-faint)" }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip content={<RevenueTooltip />} />
                    <Area
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Collected"
                      stackId="gapBand"
                      stroke="none"
                      fill="transparent"
                      isAnimationActive={false}
                    />
                    <Area
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Outstanding"
                      stackId="gapBand"
                      stroke="none"
                      fill="var(--cb-c4)"
                      fillOpacity={0.18}
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Expected"
                      stroke="var(--cb-c1)"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={{
                        r: points.length === 1 ? 5 : 3.5,
                        fill: "var(--cb-c1)",
                        stroke: "var(--cb-surface)",
                        strokeWidth: 1.5,
                      }}
                    />
                    <Line
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Collected"
                      stroke="var(--cb-c3)"
                      strokeWidth={3}
                      dot={(props) => {
                        const { cx, cy, payload: pt } = props as {
                          cx?: number;
                          cy?: number;
                          payload?: ChartPoint;
                        };
                        if (cx === undefined || cy === undefined || !pt) {
                          return <g key="empty-dot" />;
                        }
                        const hasPending = pt.Outstanding > 0;
                        return (
                          <circle
                            key={pt.billingMonth}
                            cx={cx}
                            cy={cy}
                            r={points.length === 1 ? 6 : 4.5}
                            fill={hasPending ? "var(--cb-c5)" : "var(--cb-c3)"}
                            stroke="var(--cb-surface)"
                            strokeWidth={2}
                          />
                        );
                      }}
                      activeDot={{
                        r: 6.5,
                        stroke: "var(--cb-surface)",
                        strokeWidth: 2,
                      }}
                    />
                  </ComposedChart>
                ) : (
                  <ComposedChart
                    data={points}
                    margin={{ top: 10, right: 4, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="r2ExpectedGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="var(--cb-c1)"
                          stopOpacity={0.22}
                        />
                        <stop
                          offset="95%"
                          stopColor="var(--cb-c1)"
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                      <linearGradient
                        id="r2CollectedGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="var(--cb-c3)"
                          stopOpacity={0.42}
                        />
                        <stop
                          offset="95%"
                          stopColor="var(--cb-c3)"
                          stopOpacity={0.04}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--cb-line)"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "var(--cb-faint)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="revenue"
                      tickFormatter={(v) =>
                        maskCompactINR(formatCompactINR(v))
                      }
                      tick={{ fontSize: 11, fill: "var(--cb-faint)" }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <YAxis
                      yAxisId="rate"
                      orientation="right"
                      domain={[
                        (min: number) => Math.max(0, Math.floor(min - 1)),
                        (max: number) => Math.ceil(max + 1),
                      ]}
                      tickFormatter={formatRateAxis}
                      tick={{ fontSize: 11, fill: "var(--cb-faint)" }}
                      axisLine={false}
                      tickLine={false}
                      width={44}
                    />
                    <Tooltip content={<RevenueTooltip />} />
                    <Area
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Expected"
                      stroke="var(--cb-c1)"
                      strokeOpacity={0.65}
                      strokeWidth={1.75}
                      fill="url(#r2ExpectedGrad)"
                    />
                    <Area
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Collected"
                      stroke="var(--cb-c3)"
                      strokeWidth={2.75}
                      fill="url(#r2CollectedGrad)"
                      dot={{
                        r: points.length === 1 ? 5.5 : 3.5,
                        fill: "var(--cb-c3)",
                        stroke: "var(--cb-surface)",
                        strokeWidth: 1.5,
                      }}
                    />
                    <Line
                      yAxisId="rate"
                      type="monotone"
                      dataKey="rate"
                      stroke="var(--cb-c1)"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{
                        r: 3,
                        fill: "var(--cb-c1)",
                        stroke: "var(--cb-surface)",
                        strokeWidth: 1.5,
                      }}
                    />
                  </ComposedChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cb-line)] pt-2.5 text-[11px] cb-faint">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={12} className="text-[var(--cb-primary)]" aria-hidden="true" />
            {chartType === "lens"
              ? "Hatched background = Expected · Solid gradient lens = Collected"
              : chartType === "bar"
                ? "Paired capsule bars with cycle clearance %"
                : chartType === "line"
                  ? "Shaded gap highlights unpaid shortfall"
                  : "Dashed overlay shows effective ₹/kWh tariff"}
          </span>
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <BarChart3 size={12} aria-hidden="true" />
              {groupedMonths.length} cycles
            </span>
            <span className="inline-flex items-center gap-1">
              <LineIcon size={12} aria-hidden="true" />
              {maskINR(latestMetrics.collected)} collected
            </span>
          </span>
        </div>
      </CorbelLand>
    </div>
  );
}
