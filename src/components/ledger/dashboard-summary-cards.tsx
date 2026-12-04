"use client";

import { usePrivacy } from "@/components/privacy/privacy-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  calculateDashboardMetrics,
  formatMonthLabel,
} from "@/lib/billing-math";
import type { Invoice } from "@/types/billing";

interface DashboardSummaryCardsProps {
  latestMonth: string | null;
  latestInvoices: Invoice[];
  previousInvoices?: Invoice[];
  recentHistory?: Array<{ billingMonth: string; invoices: Invoice[] }>;
}

export function DashboardSummaryCards({
  latestMonth,
  latestInvoices,
  previousInvoices = [],
  recentHistory = [],
}: DashboardSummaryCardsProps) {
  const { maskINR } = usePrivacy();
  const metrics = calculateDashboardMetrics(latestInvoices);
  const prevMetrics = calculateDashboardMetrics(previousInvoices);
  const monthText = latestMonth ? formatMonthLabel(latestMonth) : "No Bills Yet";

  const collectedPct =
    metrics.expectedRevenue > 0
      ? Math.round((metrics.collected / metrics.expectedRevenue) * 100)
      : 0;
  const pendingPct = metrics.expectedRevenue > 0 ? Math.max(0, 100 - collectedPct) : 0;

  const hasPrevious = previousInvoices.length > 0 && prevMetrics.expectedRevenue > 0;
  const momDeltaPct = hasPrevious
    ? ((metrics.expectedRevenue - prevMetrics.expectedRevenue) /
        prevMetrics.expectedRevenue) *
      100
    : null;

  const sparkBars = [...recentHistory]
    .slice(0, 6)
    .reverse()
    .map((m) => calculateDashboardMetrics(m.invoices).expectedRevenue);
  const sparkMax = Math.max(1, ...sparkBars);

  const rentPaidCount = latestInvoices.filter((i) => i.rentPaid).length;
  const pendingSpacesCount = latestInvoices.filter(
    (i) => !(i.rentPaid && i.electricityPaid && i.maintenancePaid)
  ).length;
  const totalSpaces = Math.max(1, latestInvoices.length);
  const clearedPct = (metrics.clearedCount / totalSpaces) * 100;
  const partialPct = (metrics.partialCount / totalSpaces) * 100;
  const unpaidPct = (metrics.unpaidCount / totalSpaces) * 100;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* 1. Expected Revenue + MoM Delta + Micro Sparkline */}
      <Card className="relative overflow-hidden hover:border-primary/35 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-0.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-xl"
        />
        <CardHeader className="flex flex-row items-center justify-between pb-1.5">
          <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Expected Revenue
          </CardTitle>
          {momDeltaPct !== null ? (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                momDeltaPct > 0.1
                  ? "bg-tone-collected-accent/12 text-tone-collected"
                  : momDeltaPct < -0.1
                    ? "bg-tone-danger-accent/12 text-tone-danger"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {momDeltaPct > 0.1
                ? `+${momDeltaPct.toFixed(1)}% MoM`
                : momDeltaPct < -0.1
                  ? `${momDeltaPct.toFixed(1)}% MoM`
                  : "Steady MoM"}
            </span>
          ) : (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
              Target
            </span>
          )}
        </CardHeader>
        <CardContent className="flex items-end justify-between gap-2">
          <div>
            <div className="text-2xl xl:text-[28px] font-semibold tracking-tight text-card-foreground tabular-nums leading-none">
              {maskINR(metrics.expectedRevenue)}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Rent + Utility ({monthText})
            </p>
          </div>

          {sparkBars.length > 1 && (
            <svg
              aria-hidden="true"
              className="h-8 w-16 shrink-0 text-primary"
              viewBox="0 0 64 32"
              fill="currentColor"
            >
              {sparkBars.map((val, idx) => {
                const barH = Math.max(5, Math.round((val / sparkMax) * 28));
                const x = idx * 10 + 3;
                const y = 30 - barH;
                const opacity = 0.3 + ((idx + 1) / sparkBars.length) * 0.7;
                return (
                  <rect
                    key={idx}
                    x={x}
                    y={y}
                    width="6"
                    height={barH}
                    rx="2"
                    opacity={opacity}
                  />
                );
              })}
            </svg>
          )}
        </CardContent>
      </Card>

      {/* 2. Collected + Theme-Aware Progress Bar */}
      <Card className="relative overflow-hidden hover:border-tone-collected-accent/35 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-0.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tone-collected-accent/12 blur-xl"
        />
        <CardHeader className="flex flex-row items-center justify-between pb-1.5">
          <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Collected
          </CardTitle>
          <span className="rounded-full bg-tone-collected-accent/12 px-2 py-0.5 text-[10px] font-semibold text-tone-collected tabular-nums">
            {collectedPct}%
          </span>
        </CardHeader>
        <CardContent>
          <div className="text-2xl xl:text-[28px] font-semibold tracking-tight text-tone-collected tabular-nums leading-none">
            {maskINR(metrics.collected)}
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-tone-collected-accent transition-all duration-300"
              style={{ width: `${collectedPct}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1.5 tabular-nums">
            {rentPaidCount} of {latestInvoices.length} rent components paid
          </p>
        </CardContent>
      </Card>

      {/* 3. Outstanding + Theme-Aware Pending Ratio Bar */}
      <Card className="relative overflow-hidden hover:border-tone-outstanding-accent/35 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-0.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-tone-outstanding-accent/12 blur-xl"
        />
        <CardHeader className="flex flex-row items-center justify-between pb-1.5">
          <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Outstanding
          </CardTitle>
          <span className="rounded-full bg-tone-outstanding-accent/12 px-2 py-0.5 text-[10px] font-semibold text-tone-outstanding tabular-nums">
            {pendingPct}% left
          </span>
        </CardHeader>
        <CardContent>
          <div className="text-2xl xl:text-[28px] font-semibold tracking-tight text-tone-outstanding tabular-nums leading-none">
            {maskINR(metrics.outstanding)}
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-tone-outstanding-accent transition-all duration-300"
              style={{ width: `${pendingPct}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground mt-1.5 tabular-nums">
            {pendingSpacesCount === 0
              ? "All dues settled"
              : `Pending across ${pendingSpacesCount} space${pendingSpacesCount === 1 ? "" : "s"}`}
          </p>
        </CardContent>
      </Card>

      {/* 4. Tenant Clearance + 3-Segment Proportional Bar */}
      <Card className="relative overflow-hidden hover:border-primary/35 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-0.5">
        <CardHeader className="flex flex-row items-center justify-between pb-1.5">
          <CardTitle className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Tenant Clearance
          </CardTitle>
          <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
            {latestInvoices.length} unit{latestInvoices.length === 1 ? "" : "s"}
          </span>
        </CardHeader>
        <CardContent>
          <div className="text-2xl xl:text-[28px] font-semibold tracking-tight text-card-foreground tabular-nums leading-none">
            {metrics.clearedCount} / {latestInvoices.length}
          </div>
          <div className="mt-3 flex h-1.5 w-full gap-0.5 rounded-full bg-muted overflow-hidden">
            {clearedPct > 0 && (
              <div
                className="h-full bg-tone-collected-accent transition-all"
                style={{ width: `${clearedPct}%` }}
              />
            )}
            {partialPct > 0 && (
              <div
                className="h-full bg-tone-outstanding-accent transition-all"
                style={{ width: `${partialPct}%` }}
              />
            )}
            {unpaidPct > 0 && (
              <div
                className="h-full bg-tone-danger-accent transition-all"
                style={{ width: `${unpaidPct}%` }}
              />
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-tone-collected-accent" />
              {metrics.clearedCount} cleared
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-tone-outstanding-accent" />
              {metrics.partialCount} partial
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-tone-danger-accent" />
              {metrics.unpaidCount} unpaid
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
