"use client";

import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { m } from "motion/react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  BarChart3,
  LineChart as LineIcon,
  TrendingUp,
  Zap,
} from "lucide-react";
import { SPRING_PILL } from "@/components/motion/motion-provider";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HoverTip, InfoHint } from "@/components/ui/tooltip";
import {
  calculateDashboardMetrics,
  getInvoiceElectricityAmount,
} from "@/lib/billing-math";
import { useCursorTorch } from "@/lib/use-scroll-spotlight";
import type { Invoice } from "@/types/billing";

interface CollectionTrendChartProps {
  groupedMonths: Array<{ billingMonth: string; invoices: Invoice[] }>;
}

type ChartType = "bar" | "line" | "area";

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
  return `₹${val}`;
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
    <div className="rounded-xl border border-border bg-popover px-3 py-2.5 text-xs text-popover-foreground shadow-lg space-y-1.5 min-w-[185px]">
      <div className="font-bold flex items-center justify-between gap-4 border-b border-border/60 pb-1">
        <span>{label}</span>
        <span className="text-tone-collected font-mono">{meta.pct}% cleared</span>
      </div>

      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--chart-1)" }}
            />
            Expected
          </span>
          <span className="font-mono font-semibold">{maskINR(meta.Expected)}</span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--tone-collected-accent)" }}
            />
            Collected
          </span>
          <span className="font-mono font-semibold text-tone-collected">
            {maskINR(meta.Collected)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--tone-outstanding-accent)" }}
            />
            Outstanding
          </span>
          <span className="font-mono font-semibold text-tone-outstanding">
            {maskINR(meta.Outstanding)}
          </span>
        </div>
      </div>

      {meta.rate > 0 && (
        <div className="border-t border-border/60 pt-1 text-[11px] text-muted-foreground flex justify-between gap-4 tabular-nums">
          <span>Effective Rate</span>
          <span className="font-mono font-medium text-foreground">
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
  // Center the percentage pill directly over the Expected + Collected capsule pair
  const centerX = nx + nw + 3;
  return (
    <text
      x={centerX}
      y={ny - 7}
      textAnchor="middle"
      fill="var(--foreground)"
      fontSize={11}
      fontWeight={600}
    >
      {value}
    </text>
  );
}

export function CollectionTrendChart({
  groupedMonths,
}: CollectionTrendChartProps) {
  const { hideAmounts, maskINR, maskCompactINR } = usePrivacy();
  const [chartType, setChartType] = useState<ChartType>("bar");
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const { onPointerMove, onPointerLeave } = useCursorTorch();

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
  const latestClearedPct =
    latestMetrics.expectedRevenue > 0
      ? ((latestMetrics.collected / latestMetrics.expectedRevenue) * 100).toFixed(1)
      : "0.0";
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
      {/* Main Chart Card (Option D Capsule Pill Bars / Line L1 / Area R2) */}
      <Card
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={{ "--torch-color": "var(--primary)" } as CSSProperties}
        className="lg:col-span-8 cursor-torch relative overflow-hidden"
      >
        <CardHeader className="pb-3 flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="flex items-center gap-1.5 text-sm font-semibold">
                <span>
                  {chartType === "bar"
                    ? "Monthly Target vs Collected"
                    : chartType === "line"
                      ? "Expected vs Collected Trend & Shortfall Gap"
                      : "Cashflow Velocity & Tariff Overlay"}
                </span>
                <InfoHint text="Switch between bar, trend line, and cashflow area views across months." />
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                {points.length === 1
                  ? "1 billing cycle recorded • Multi-month trend builds from cycle 2+"
                  : chartType === "bar"
                    ? `Clearance % shown above bars • Last ${points.length} cycles`
                    : `Last ${points.length} billing cycles • Hover for breakdown`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Context-Aware Legend */}
            <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 rounded-xs ${
                    chartType === "bar" ? "opacity-40" : ""
                  }`}
                  style={{ backgroundColor: "var(--chart-1)" }}
                />
                Expected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-xs"
                  style={{ backgroundColor: "var(--tone-collected-accent)" }}
                />
                Collected
              </span>
              {chartType === "line" && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs opacity-60"
                    style={{ backgroundColor: "var(--tone-outstanding-accent)" }}
                  />
                  Gap
                </span>
              )}
              {chartType === "area" && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-0.5 w-3.5 border-t-2 border-dashed"
                    style={{ borderColor: "var(--chart-1)" }}
                  />
                  Rate (₹/kWh)
                </span>
              )}
            </div>

            <div className="inline-flex rounded-lg border border-border/60 bg-muted/60 p-0.5 text-xs">
              {(
                [
                  {
                    id: "bar",
                    label: "Bar",
                    Icon: BarChart3,
                    tip: "Compare monthly billed target vs collected revenue",
                  },
                  {
                    id: "line",
                    label: "Line",
                    Icon: LineIcon,
                    tip: "View collection trend line and pending gap",
                  },
                  {
                    id: "area",
                    label: "Area",
                    Icon: TrendingUp,
                    tip: "View cashflow velocity with electricity rate overlay",
                  },
                ] as const
              ).map(({ id, label, Icon, tip }) => {
                const selected = chartType === id;
                return (
                  <HoverTip key={id} text={tip}>
                    <button
                      type="button"
                      onClick={() => setChartType(id)}
                      className={`relative inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors duration-200 ${
                        selected
                          ? "text-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {selected && (
                        <m.span
                          layoutId="chart-type-pill"
                          transition={SPRING_PILL}
                          className="absolute inset-0 rounded-md bg-card shadow-sm"
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{label}</span>
                    </button>
                  </HoverTip>
                );
              })}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <div className="h-64 xl:h-72 w-full">
            {!mounted ? (
              <div className="h-full w-full rounded-lg bg-muted/20 animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {chartType === "bar" ? (
                  /* Option D: Executive Minimal Bento — Capsule Paired Pill Bars + % Labels */
                  <BarChart
                    data={points}
                    barGap={6}
                    barCategoryGap="24%"
                    margin={{ top: 24, right: 12, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="optDPillCollected" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="0%"
                          stopColor="var(--tone-collected-accent)"
                          stopOpacity={1}
                        />
                        <stop
                          offset="100%"
                          stopColor="var(--tone-collected-accent)"
                          stopOpacity={0.82}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) => maskCompactINR(formatCompactINR(v))}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--muted)", opacity: 0.25 }}
                      content={<RevenueTooltip />}
                    />
                    <Bar
                      dataKey="Expected"
                      barSize={14}
                      fill="var(--chart-1)"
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
                  /* Line L1: Smooth Expected vs Collected Spline + Tinted Shortfall Gap */
                  <ComposedChart
                    data={points}
                    margin={{ top: 10, right: 10, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="revenue"
                      tickFormatter={(v) => maskCompactINR(formatCompactINR(v))}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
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
                      fill="var(--tone-outstanding-accent)"
                      fillOpacity={0.18}
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Expected"
                      stroke="var(--chart-1)"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={{
                        r: points.length === 1 ? 5 : 3.5,
                        fill: "var(--chart-1)",
                        stroke: "var(--card)",
                        strokeWidth: 1.5,
                      }}
                    />
                    <Line
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Collected"
                      stroke="var(--tone-collected-accent)"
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
                            fill={
                              hasPending
                                ? "var(--tone-outstanding-accent)"
                                : "var(--tone-collected-accent)"
                            }
                            stroke="var(--card)"
                            strokeWidth={2}
                          />
                        );
                      }}
                      activeDot={{
                        r: 6.5,
                        stroke: "var(--card)",
                        strokeWidth: 2,
                      }}
                    />
                  </ComposedChart>
                ) : (
                  /* Area R2: Layered Fintech Mist (Expected) + Rich Glow (Collected) + Rate Overlay */
                  <ComposedChart
                    data={points}
                    margin={{ top: 10, right: 4, left: -8, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="r2ExpectedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="r2CollectedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor="var(--tone-collected-accent)"
                          stopOpacity={0.42}
                        />
                        <stop
                          offset="95%"
                          stopColor="var(--tone-collected-accent)"
                          stopOpacity={0.04}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="revenue"
                      tickFormatter={(v) => maskCompactINR(formatCompactINR(v))}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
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
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      axisLine={false}
                      tickLine={false}
                      width={44}
                    />
                    <Tooltip content={<RevenueTooltip />} />
                    <Area
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Expected"
                      stroke="var(--chart-1)"
                      strokeOpacity={0.65}
                      strokeWidth={1.75}
                      fill="url(#r2ExpectedGrad)"
                    />
                    <Area
                      yAxisId="revenue"
                      type="monotone"
                      dataKey="Collected"
                      stroke="var(--tone-collected-accent)"
                      strokeWidth={2.75}
                      fill="url(#r2CollectedGrad)"
                      dot={{
                        r: points.length === 1 ? 5.5 : 3.5,
                        fill: "var(--tone-collected-accent)",
                        stroke: "var(--card)",
                        strokeWidth: 1.5,
                      }}
                    />
                    <Line
                      yAxisId="rate"
                      type="monotone"
                      dataKey="rate"
                      stroke="var(--chart-1)"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{
                        r: 3,
                        fill: "var(--chart-1)",
                        stroke: "var(--card)",
                        strokeWidth: 1.5,
                      }}
                    />
                  </ComposedChart>
                )}
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Option D Right Column: 2 Stacked Executive Bento Micro-Cards */}
      <div className="lg:col-span-4 flex flex-col gap-4 justify-between">
        {/* Bento Micro-Card 1: Effective Rate Trend Sparkline */}
        <Card
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          style={{ "--torch-color": "var(--primary)" } as CSSProperties}
          className="cursor-torch relative overflow-hidden flex-1 flex flex-col justify-between"
        >
          <CardHeader className="pb-1.5">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Effective Rate Trend
              </CardTitle>
              <Badge variant="outline" className="font-mono text-xs font-bold text-primary">
                {maskINR(latestRate, 2)}/kWh
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 flex-1 flex flex-col justify-between">
            <div className="h-16 w-full">
              {!mounted ? (
                <div className="h-full w-full rounded-md bg-muted/20 animate-pulse" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={points}
                    margin={{ top: 6, right: 6, left: 6, bottom: 4 }}
                  >
                    <YAxis
                      hide
                      domain={[
                        (min: number) => Math.max(0, min - 0.5),
                        (max: number) => max + 0.5,
                      ]}
                    />
                    <Line
                      type="monotone"
                      dataKey="rate"
                      stroke="var(--primary)"
                      strokeWidth={2.5}
                      dot={{
                        r: 3.5,
                        fill: "var(--primary)",
                        stroke: "var(--card)",
                        strokeWidth: 1.5,
                      }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            {topConsumer ? (
              <div className="rounded-lg border border-border/60 bg-muted/35 px-3 py-2 text-xs flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 min-w-0 text-muted-foreground">
                  <Zap className="h-3.5 w-3.5 text-tone-outstanding shrink-0" />
                  <span className="truncate font-medium text-foreground">
                    #{topConsumer.shop} {topConsumer.businessName}
                  </span>
                </span>
                <span className="font-mono font-semibold text-foreground shrink-0 tabular-nums">
                  {topConsumer.unitsConsumed} kWh
                </span>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Last {points.length} billing cycle{points.length === 1 ? "" : "s"} tariff movement
              </p>
            )}
          </CardContent>
        </Card>

        {/* Bento Micro-Card 2: Revenue Split Horizontal Segmented Pill Bar */}
        <Card
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          style={{ "--torch-color": "var(--tone-collected-accent)" } as CSSProperties}
          className="cursor-torch relative overflow-hidden flex-1 flex flex-col justify-between"
        >
          <CardHeader className="pb-1.5">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Revenue Split ({shortMonthLabel(latestGroup.billingMonth)})
              </CardTitle>
              <span className="font-mono text-xs font-semibold tabular-nums">
                {maskINR(mixTotalRaw)}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-3 w-full rounded-full bg-muted overflow-hidden flex gap-0.5">
              {rentPct > 0 && (
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${rentPct}%`,
                    backgroundColor: "var(--chart-1)",
                  }}
                />
              )}
              {elecPct > 0 && (
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${elecPct}%`,
                    backgroundColor: "var(--tone-collected-accent)",
                  }}
                />
              )}
              {maintPct > 0 && (
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${maintPct}%`,
                    backgroundColor: "var(--tone-outstanding-accent)",
                  }}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--chart-1)" }}
                />
                Rent {rentPct}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--tone-collected-accent)" }}
                />
                Elec {elecPct}%
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: "var(--tone-outstanding-accent)" }}
                />
                Maint {maintPct}%
              </span>
            </div>

            <div className="pt-2 border-t border-border/60 flex items-center justify-between text-xs tabular-nums">
              <span className="text-muted-foreground">Cycle Clearance</span>
              <span className="font-mono font-semibold text-tone-collected">
                {latestClearedPct}% cleared
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
