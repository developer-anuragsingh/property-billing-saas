"use client";

import { m } from "motion/react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  IndianRupee,
  Info,
  Users,
  Wallet,
} from "lucide-react";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import {
  CORBEL_BACK,
  CORBEL_EXPO,
  CORBEL_IN_OUT,
  CorbelCount,
  CorbelDelta,
} from "@/components/ui/corbel-primitives";
import { AnimatedINR } from "@/components/ui/animated-number";
import { HoverTip } from "@/components/ui/tooltip";
import {
  calculateDashboardMetrics,
  formatMonthLabel,
} from "@/lib/billing-math";
import { cn } from "@/lib/utils";
import type { Invoice } from "@/types/billing";

interface DashboardSummaryCardsProps {
  latestMonth: string | null;
  latestInvoices: Invoice[];
  previousInvoices?: Invoice[];
  recentHistory?: Array<{ billingMonth: string; invoices: Invoice[] }>;
}

const fillY = (v: number, max: number) => (1 - Math.min(1, v / max)) * 100;

function MiniBars({ values, delay }: { values: number[]; delay: number }) {
  const safe = values.length > 0 ? values : [0, 0, 0];
  const max = Math.max(1, ...safe);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {safe.map((v, i) => (
        <span
          key={i}
          className="cb-well relative w-[12px] overflow-hidden rounded-[5px]"
        >
          <m.span
            className="absolute inset-0 rounded-[5px]"
            style={{
              background:
                i === safe.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)",
            }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v * 0.92, max)}%` }}
            transition={{
              duration: 0.9,
              ease: CORBEL_EXPO,
              delay: delay + i * 0.07,
            }}
          />
        </span>
      ))}
    </span>
  );
}

function MiniSpark({ values, delay }: { values: number[]; delay: number }) {
  const pts = values.length >= 2 ? values : [0, values[0] ?? 1];
  const lo = Math.min(...pts) * 0.85;
  const hi = Math.max(...pts, lo + 1);
  const xy = pts.map(
    (v, i) =>
      [4 + i * (76 / Math.max(1, pts.length - 1)), 34 - ((v - lo) / (hi - lo)) * 28] as const
  );
  const line = xy
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const end = xy[xy.length - 1] ?? [80, 20];

  return (
    <svg viewBox="0 0 84 40" className="h-10 w-[84px] overflow-visible">
      <m.path
        d={line}
        fill="none"
        stroke="var(--cb-c1)"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, ease: CORBEL_IN_OUT, delay }}
      />
      <m.circle
        cx={end[0]}
        cy={end[1]}
        r={3.2}
        fill="var(--cb-surface)"
        stroke="var(--cb-c1)"
        strokeWidth={2.2}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.45, ease: CORBEL_BACK, delay: delay + 0.9 }}
      />
    </svg>
  );
}

function MiniRing({ share, delay }: { share: number; delay: number }) {
  const clamped = Math.max(0, Math.min(1, share));
  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          strokeWidth={5}
          stroke="var(--cb-well)"
        />
        <m.circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          strokeWidth={5}
          stroke="var(--cb-c3)"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ duration: 1.2, ease: CORBEL_IN_OUT, delay }}
        />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[11px] font-semibold">
        <CorbelCount
          value={clamped * 100}
          format={(n) => `${Math.round(n)}%`}
          duration={1.1}
          delay={delay}
        />
      </b>
    </span>
  );
}

function MiniEqualiser({
  cleared,
  partial,
  unpaid,
  delay,
}: {
  cleared: number;
  partial: number;
  unpaid: number;
  delay: number;
}) {
  const total = Math.max(1, cleared + partial + unpaid);
  const bars = [
    0.45,
    0.65,
    0.52,
    Math.max(0.2, cleared / total),
    Math.max(0.2, (cleared + partial * 0.6) / total),
    0.72,
    0.58,
    Math.max(0.25, cleared / total),
  ];
  return (
    <span className="flex h-[42px] items-stretch gap-[3px]">
      {bars.map((v, i) => (
        <span
          key={i}
          className="cb-well relative w-[5px] overflow-hidden rounded-[3px]"
        >
          <m.span
            className="absolute inset-0 rounded-[3px]"
            style={{
              background:
                i === bars.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)",
            }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v, 1)}%` }}
            transition={{
              duration: 0.85,
              ease: CORBEL_EXPO,
              delay: delay + i * 0.04,
            }}
          />
        </span>
      ))}
    </span>
  );
}

export function DashboardSummaryCards({
  latestMonth,
  latestInvoices,
  previousInvoices = [],
  recentHistory = [],
}: DashboardSummaryCardsProps) {
  usePrivacy();
  const metrics = calculateDashboardMetrics(latestInvoices);
  const prevMetrics = calculateDashboardMetrics(previousInvoices);
  const monthText = latestMonth ? formatMonthLabel(latestMonth) : "No Bills Yet";

  const collectedShare =
    metrics.expectedRevenue > 0
      ? metrics.collected / metrics.expectedRevenue
      : 0;
  const collectedPct = Math.round(collectedShare * 100);
  const pendingShare =
    metrics.expectedRevenue > 0
      ? Math.max(0, metrics.outstanding / metrics.expectedRevenue)
      : 0;
  const pendingPct = Math.round(pendingShare * 100);

  const hasPrevious =
    previousInvoices.length > 0 && prevMetrics.expectedRevenue > 0;
  const momDeltaRatio = hasPrevious
    ? (metrics.expectedRevenue - prevMetrics.expectedRevenue) /
      prevMetrics.expectedRevenue
    : null;

  const sparkExpected = [...recentHistory]
    .slice(0, 6)
    .reverse()
    .map((m) => calculateDashboardMetrics(m.invoices).expectedRevenue);

  const sparkCollected = [...recentHistory]
    .slice(0, 6)
    .reverse()
    .map((m) => calculateDashboardMetrics(m.invoices).collected);

  const rentPaidCount = latestInvoices.filter((i) => i.rentPaid).length;
  const pendingSpacesCount = latestInvoices.filter(
    (i) => !(i.rentPaid && i.electricityPaid && i.maintenancePaid)
  ).length;

  return (
    <section
      aria-label="Key billing figures"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Expected Revenue — Sky Tile */}
      <m.article
        className="cb-tile cb-sky grid min-w-0 gap-3 px-5 pb-4 pt-[18px]"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: CORBEL_BACK, delay: 0.06 }}
        whileHover={{ y: -3, transition: { duration: 0.3, ease: CORBEL_BACK } }}
      >
        <h2 className="cb-muted flex items-center justify-between gap-2 text-[12.5px] font-semibold">
          <span className="inline-flex items-center gap-1.5 truncate">
            <IndianRupee size={13} className="shrink-0 opacity-80" aria-hidden="true" />
            Expected Revenue
            <HoverTip text="Total billed rent, electricity, and maintenance for the latest cycle.">
              <span className="cb-faint inline-grid place-items-center cursor-help">
                <Info size={13} aria-hidden="true" />
              </span>
            </HoverTip>
          </span>
          <span className="rounded-full bg-white/45 px-2 py-0.5 text-[10px] font-bold">
            {monthText}
          </span>
        </h2>
        <div className="flex items-end justify-between gap-3">
          <div className="grid min-w-0 gap-2">
            <p className="whitespace-nowrap text-[24px] sm:text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] tabular-nums">
              <AnimatedINR value={metrics.expectedRevenue} />
            </p>
            <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12px]">
              {momDeltaRatio !== null ? (
                <>
                  <CorbelDelta value={momDeltaRatio} />
                  <span>vs prev cycle</span>
                </>
              ) : (
                <span>Rent + Utility target</span>
              )}
            </p>
          </div>
          <div className="flex h-11 w-[82px] flex-none items-end justify-end" aria-hidden="true">
            <MiniBars values={sparkExpected.slice(-4)} delay={0.18} />
          </div>
        </div>
        <div className="cb-muted flex items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-[12px] font-medium">
          <Building2 size={13} className="shrink-0 opacity-75" aria-hidden="true" />
          <span>
            {latestInvoices.length} billed unit{latestInvoices.length === 1 ? "" : "s"} in cycle
          </span>
        </div>
      </m.article>

      {/* 2. Collected — Mint Tile */}
      <m.article
        className="cb-tile cb-mint grid min-w-0 gap-3 px-5 pb-4 pt-[18px]"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: CORBEL_BACK, delay: 0.13 }}
        whileHover={{ y: -3, transition: { duration: 0.3, ease: CORBEL_BACK } }}
      >
        <h2 className="cb-muted flex items-center justify-between gap-2 text-[12.5px] font-semibold">
          <span className="inline-flex items-center gap-1.5 truncate">
            <CheckCircle2 size={13} className="shrink-0 opacity-80" aria-hidden="true" />
            Collected
            <HoverTip text="Payments received so far in the latest billing cycle.">
              <span className="cb-faint inline-grid place-items-center cursor-help">
                <Info size={13} aria-hidden="true" />
              </span>
            </HoverTip>
          </span>
          <span className="rounded-full bg-white/55 px-2 py-0.5 text-[10px] font-bold tabular-nums">
            {collectedPct}%
          </span>
        </h2>
        <div className="flex items-end justify-between gap-3">
          <div className="grid min-w-0 gap-2">
            <p className="whitespace-nowrap text-[24px] sm:text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] tabular-nums">
              <AnimatedINR value={metrics.collected} />
            </p>
            <p className="cb-faint flex items-center gap-1.5 text-[12px]">
              <CorbelDelta value={collectedShare} />
              <span>of billed</span>
            </p>
          </div>
          <div className="flex h-11 w-[84px] flex-none items-end justify-end" aria-hidden="true">
            <MiniSpark values={sparkCollected} delay={0.24} />
          </div>
        </div>
        <div className="cb-muted flex items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-[12px] font-medium tabular-nums">
          <Wallet size={13} className="shrink-0 opacity-75" aria-hidden="true" />
          <span>
            {rentPaidCount} of {latestInvoices.length} rent components paid
          </span>
        </div>
      </m.article>

      {/* 3. Outstanding — Lemon Tile */}
      <m.article
        className="cb-tile cb-lemon grid min-w-0 gap-3 px-5 pb-4 pt-[18px]"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: CORBEL_BACK, delay: 0.2 }}
        whileHover={{ y: -3, transition: { duration: 0.3, ease: CORBEL_BACK } }}
      >
        <h2 className="cb-muted flex items-center justify-between gap-2 text-[12.5px] font-semibold">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Clock size={13} className="shrink-0 opacity-80" aria-hidden="true" />
            Outstanding
            <HoverTip text="Remaining unpaid dues across rent, electricity, and maintenance.">
              <span className="cb-faint inline-grid place-items-center cursor-help">
                <Info size={13} aria-hidden="true" />
              </span>
            </HoverTip>
          </span>
          <span className="rounded-full bg-white/55 px-2 py-0.5 text-[10px] font-bold tabular-nums">
            {pendingPct}% left
          </span>
        </h2>
        <div className="flex items-end justify-between gap-3">
          <div className="grid min-w-0 gap-2">
            <p className="whitespace-nowrap text-[24px] sm:text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] tabular-nums">
              <AnimatedINR value={metrics.outstanding} />
            </p>
            <p className="cb-faint flex items-center gap-1.5 text-[12px]">
              <CorbelDelta value={-pendingShare} points />
              <span>pending</span>
            </p>
          </div>
          <div className="flex h-11 w-[50px] flex-none items-end justify-end" aria-hidden="true">
            <MiniRing share={collectedShare} delay={0.3} />
          </div>
        </div>
        <div className="cb-muted flex items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-[12px] font-medium tabular-nums">
          {pendingSpacesCount === 0 ? (
            <CheckCircle2 size={13} className="shrink-0 opacity-75" aria-hidden="true" />
          ) : (
            <AlertCircle size={13} className="shrink-0 opacity-75" aria-hidden="true" />
          )}
          <span>
            {pendingSpacesCount === 0
              ? "All dues settled"
              : `Pending across ${pendingSpacesCount} space${pendingSpacesCount === 1 ? "" : "s"}`}
          </span>
        </div>
      </m.article>

      {/* 4. Tenant Clearance — Coral Tile */}
      <m.article
        className="cb-tile cb-coral grid min-w-0 gap-3 px-5 pb-4 pt-[18px]"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: CORBEL_BACK, delay: 0.27 }}
        whileHover={{ y: -3, transition: { duration: 0.3, ease: CORBEL_BACK } }}
      >
        <h2 className="cb-muted flex items-center justify-between gap-2 text-[12.5px] font-semibold">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Users size={13} className="shrink-0 opacity-80" aria-hidden="true" />
            Tenant Clearance
            <HoverTip text="Share of spaces that have paid all three bill components.">
              <span className="cb-faint inline-grid place-items-center cursor-help">
                <Info size={13} aria-hidden="true" />
              </span>
            </HoverTip>
          </span>
          <span className="rounded-full bg-white/55 px-2 py-0.5 text-[10px] font-mono font-bold tabular-nums">
            {latestInvoices.length} unit{latestInvoices.length === 1 ? "" : "s"}
          </span>
        </h2>
        <div className="flex items-end justify-between gap-3">
          <div className="grid min-w-0 gap-2">
            <p className="whitespace-nowrap text-[24px] sm:text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] tabular-nums">
              {metrics.clearedCount} / {latestInvoices.length}
            </p>
            <p className="cb-faint text-[12px] font-medium">
              {metrics.partialCount} partial · {metrics.unpaidCount} unpaid
            </p>
          </div>
          <div className="flex h-11 w-[72px] flex-none items-end justify-end" aria-hidden="true">
            <MiniEqualiser
              cleared={metrics.clearedCount}
              partial={metrics.partialCount}
              unpaid={metrics.unpaidCount}
              delay={0.35}
            />
          </div>
        </div>
        <div className="cb-muted flex items-center gap-3 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-[11.5px] font-medium tabular-nums">
          <span className={cn("inline-flex items-center gap-1")}>
            <span className="h-2 w-2 rounded-full bg-[var(--cb-up)]" />
            {metrics.clearedCount} cleared
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[var(--cb-warn)]" />
            {metrics.partialCount} partial
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[var(--cb-down)]" />
            {metrics.unpaidCount} unpaid
          </span>
        </div>
      </m.article>
    </section>
  );
}
