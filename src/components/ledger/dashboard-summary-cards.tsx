"use client";

import type { CSSProperties } from "react";
import {
  CheckCircle2,
  Clock,
  IndianRupee,
  TrendingUp,
} from "lucide-react";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import { AnimatedINR } from "@/components/ui/animated-number";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/ui/tooltip";
import {
  calculateDashboardMetrics,
  formatMonthLabel,
} from "@/lib/billing-math";
import { useCursorTorch, useScrollSpotlight } from "@/lib/use-scroll-spotlight";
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
  usePrivacy();
  const { setCardRef, setMeshRef } = useScrollSpotlight(4, 280);
  const { onPointerMove, onPointerLeave } = useCursorTorch();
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
      {/* 1. Expected Revenue + Combo 1 Spotlight + MoM Delta + Sparkline */}
      <Card
        ref={setCardRef(0)}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={
          {
            "--glow": "var(--primary)",
            "--torch-color": "var(--primary)",
          } as CSSProperties
        }
        className="edge-spotlight cursor-torch relative overflow-hidden hover:border-primary/45 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-1"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/15 blur-2xl"
        />
        <div
          ref={setMeshRef(0)}
          aria-hidden="true"
          className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 text-primary opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              "linear-gradient(90deg, transparent calc(var(--beam-center, 88%) - 26%), var(--primary) var(--beam-center, 88%), transparent calc(var(--beam-center, 88%) + 20%))",
          }}
        />
        <CardHeader className="relative z-10 flex flex-row items-center justify-between pb-1.5">
          <CardTitle className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary backdrop-blur-sm">
              <TrendingUp className="h-3.5 w-3.5" />
            </span>
            <span>Expected Revenue</span>
            <InfoHint text="Total billed rent, electricity, and maintenance for the latest cycle." />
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
        <CardContent className="relative z-10 flex items-end justify-between gap-2">
          <div>
            <div className="text-2xl xl:text-[28px] font-semibold tracking-tight text-card-foreground tabular-nums leading-none">
              <AnimatedINR value={metrics.expectedRevenue} />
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

      {/* 2. Collected + Combo 1 Spotlight + Theme-Aware Progress Bar */}
      <Card
        ref={setCardRef(1)}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={
          {
            "--glow": "var(--tone-collected-accent)",
            "--torch-color": "var(--tone-collected-accent)",
          } as CSSProperties
        }
        className="edge-spotlight cursor-torch relative overflow-hidden hover:border-tone-collected-accent/45 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-1"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-tone-collected-accent/15 blur-2xl"
        />
        <div
          ref={setMeshRef(1)}
          aria-hidden="true"
          className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 text-tone-collected-accent opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              "linear-gradient(90deg, transparent calc(var(--beam-center, 88%) - 26%), var(--tone-collected-accent) var(--beam-center, 88%), transparent calc(var(--beam-center, 88%) + 20%))",
          }}
        />
        <CardHeader className="relative z-10 flex flex-row items-center justify-between pb-1.5">
          <CardTitle className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-tone-collected-accent/25 bg-tone-collected-accent/10 text-tone-collected backdrop-blur-sm">
              <IndianRupee className="h-3.5 w-3.5" />
            </span>
            <span>Collected</span>
            <InfoHint text="Payments received so far in the latest billing cycle." />
          </CardTitle>
          <span className="rounded-full bg-tone-collected-accent/12 px-2 py-0.5 text-[10px] font-semibold text-tone-collected tabular-nums">
            {collectedPct}%
          </span>
        </CardHeader>
        <CardContent className="relative z-10">
          <div className="text-2xl xl:text-[28px] font-semibold tracking-tight text-tone-collected tabular-nums leading-none">
            <AnimatedINR value={metrics.collected} />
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

      {/* 3. Outstanding + Combo 1 Spotlight + Theme-Aware Pending Ratio Bar */}
      <Card
        ref={setCardRef(2)}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={
          {
            "--glow": "var(--tone-outstanding-accent)",
            "--torch-color": "var(--tone-outstanding-accent)",
          } as CSSProperties
        }
        className="edge-spotlight cursor-torch relative overflow-hidden hover:border-tone-outstanding-accent/45 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-1"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-tone-outstanding-accent/15 blur-2xl"
        />
        <div
          ref={setMeshRef(2)}
          aria-hidden="true"
          className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 text-tone-outstanding-accent opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              "linear-gradient(90deg, transparent calc(var(--beam-center, 88%) - 26%), var(--tone-outstanding-accent) var(--beam-center, 88%), transparent calc(var(--beam-center, 88%) + 20%))",
          }}
        />
        <CardHeader className="relative z-10 flex flex-row items-center justify-between pb-1.5">
          <CardTitle className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-tone-outstanding-accent/25 bg-tone-outstanding-accent/10 text-tone-outstanding backdrop-blur-sm">
              <Clock className="h-3.5 w-3.5" />
            </span>
            <span>Outstanding</span>
            <InfoHint text="Remaining unpaid dues across rent, electricity, and maintenance." />
          </CardTitle>
          <span className="rounded-full bg-tone-outstanding-accent/12 px-2 py-0.5 text-[10px] font-semibold text-tone-outstanding tabular-nums">
            {pendingPct}% left
          </span>
        </CardHeader>
        <CardContent className="relative z-10">
          <div className="text-2xl xl:text-[28px] font-semibold tracking-tight text-tone-outstanding tabular-nums leading-none">
            <AnimatedINR value={metrics.outstanding} />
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

      {/* 4. Tenant Clearance + Combo 1 Spotlight + 3-Segment Proportional Bar */}
      <Card
        ref={setCardRef(3)}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        style={
          {
            "--glow": "var(--primary)",
            "--torch-color": "var(--primary)",
          } as CSSProperties
        }
        className="edge-spotlight cursor-torch relative overflow-hidden hover:border-primary/45 hover:shadow-[var(--card-shadow-hover)] hover:-translate-y-1"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/15 blur-2xl"
        />
        <div
          ref={setMeshRef(3)}
          aria-hidden="true"
          className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 text-primary opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{
            background:
              "linear-gradient(90deg, transparent calc(var(--beam-center, 88%) - 26%), var(--primary) var(--beam-center, 88%), transparent calc(var(--beam-center, 88%) + 20%))",
          }}
        />
        <CardHeader className="relative z-10 flex flex-row items-center justify-between pb-1.5">
          <CardTitle className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary backdrop-blur-sm">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
            <span>Tenant Clearance</span>
            <InfoHint text="Share of spaces that have paid all three bill components." />
          </CardTitle>
          <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
            {latestInvoices.length} unit{latestInvoices.length === 1 ? "" : "s"}
          </span>
        </CardHeader>
        <CardContent className="relative z-10">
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
