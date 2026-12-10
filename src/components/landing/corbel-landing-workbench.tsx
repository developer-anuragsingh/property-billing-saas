"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import Image from "next/image";
import QRCode from "qrcode";
import {
  ArrowRight,
  Check,
  Clock,
  FileText,
  Info,
  Lock,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  CORBEL_BACK,
  CORBEL_EXPO,
  CORBEL_IN_OUT,
  CorbelCount,
  CorbelDelta,
  CorbelGauge,
  CorbelLand,
  CorbelSegmented,
  CorbelSheet,
} from "@/components/ui/corbel-primitives";
import { cn } from "@/lib/utils";

export type PropertyScope = "all" | "sunrise" | "metro";

type BillStep = "logged" | "split" | "shared" | "paid";
const BILL_FLOW: BillStep[] = ["logged", "split", "shared", "paid"];
const BILL_STEP_LABEL: Record<BillStep, string> = {
  logged: "Meter Logged",
  split: "Split Computed",
  shared: "WhatsApp Shared",
  paid: "UPI Settled",
};

const BILL_DOT_COLOR: Record<BillStep, string> = {
  logged: "var(--cb-warn)",
  split: "var(--cb-primary)",
  shared: "var(--cb-sea)",
  paid: "var(--cb-up)",
};

export interface SampleUnitBill {
  id: string;
  propertyScope: Exclude<PropertyScope, "all">;
  propertyName: string;
  unitName: string;
  tenantName: string;
  kwh: number;
  rate: number;
  prevReading: number;
  currReading: number;
  fixedAndMaint: number;
  adjustmentLabel: string;
  adjustmentAmount: number; // + for arrears, - for deduction
  partialPaid: number;
  landlordMonthlyRent: number;
  status: BillStep;
  contactsCount: number;
}

const INITIAL_SAMPLE_BILLS: SampleUnitBill[] = [
  {
    id: "unit-202",
    propertyScope: "sunrise",
    propertyName: "Sunrise Arcade",
    unitName: "Office #202",
    tenantName: "Bizloan Corp",
    kwh: 500,
    rate: 8.5,
    prevReading: 2400,
    currReading: 2900,
    fixedAndMaint: 2000,
    adjustmentLabel: "+ Prior Pending (Nov 2026)",
    adjustmentAmount: 1400,
    partialPaid: 0,
    landlordMonthlyRent: 28000,
    status: "shared",
    contactsCount: 3,
  },
  {
    id: "unit-301",
    propertyScope: "sunrise",
    propertyName: "Sunrise Arcade",
    unitName: "Hall #301",
    tenantName: "Studio North",
    kwh: 393,
    rate: 8.5,
    prevReading: 3500,
    currReading: 3893,
    fixedAndMaint: 1800,
    adjustmentLabel: "- Cleaning Cash Paid (Utility Only)",
    adjustmentAmount: -500,
    partialPaid: 1000,
    landlordMonthlyRent: 24000,
    status: "split",
    contactsCount: 2,
  },
  {
    id: "unit-101",
    propertyScope: "metro",
    propertyName: "Metro Plaza",
    unitName: "Shop #101",
    tenantName: "Apex Traders",
    kwh: 300,
    rate: 8.5,
    prevReading: 1200,
    currReading: 1500,
    fixedAndMaint: 1400,
    adjustmentLabel: "No Carry-Forward / Deductions",
    adjustmentAmount: 0,
    partialPaid: 0,
    landlordMonthlyRent: 21500,
    status: "paid",
    contactsCount: 4,
  },
  {
    id: "unit-104",
    propertyScope: "metro",
    propertyName: "Metro Plaza",
    unitName: "Shop #104",
    tenantName: "Prime Optics",
    kwh: 420,
    rate: 8.5,
    prevReading: 4100,
    currReading: 4520,
    fixedAndMaint: 1550,
    adjustmentLabel: "- Excess Credit Applied",
    adjustmentAmount: -320,
    partialPaid: 0,
    landlordMonthlyRent: 19000,
    status: "logged",
    contactsCount: 2,
  },
];

const SCOPES: { id: PropertyScope; label: string }[] = [
  { id: "all", label: "All Properties" },
  { id: "sunrise", label: "Sunrise Arcade" },
  { id: "metro", label: "Metro Plaza" },
];

const YEAR = 2026;
const CURRENT_MONTH = 9; // Oct index (0-based)
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// Monthly rent + utility collection in ₹ thousands
const COLLECTION_SERIES: Record<
  Exclude<PropertyScope, "all">,
  Record<"cur" | "prev", number[]>
> = {
  sunrise: {
    cur: [72, 76, 81, 79, 86, 94, 91, 88, 95, 98, 102, 106],
    prev: [61, 64, 68, 67, 72, 79, 75, 74, 80, 82, 85, 90],
  },
  metro: {
    cur: [46, 48, 52, 51, 55, 62, 59, 57, 61, 64, 67, 71],
    prev: [40, 42, 44, 43, 47, 51, 49, 48, 52, 54, 57, 61],
  },
};

function getSeries(scope: PropertyScope, year: "cur" | "prev"): number[] {
  if (scope !== "all") return COLLECTION_SERIES[scope][year].slice();
  return COLLECTION_SERIES.sunrise[year].map(
    (v, i) => +(v + (COLLECTION_SERIES.metro[year][i] ?? 0)).toFixed(1)
  );
}

function getAxisMax(scope: PropertyScope) {
  const top =
    Math.max(...getSeries(scope, "cur"), ...getSeries(scope, "prev")) * 1.05;
  const step = [20, 30, 40, 50, 60].find((s) => s * 4 >= top) ?? 50;
  return step * 4;
}

const SCOPE_KPI: Record<
  PropertyScope,
  {
    rentCollected: number;
    rentDelta: number;
    utilityBilled: number;
    utilityDelta: number;
    targetShare: number;
    targetDelta: number;
    settledUnits: number;
    totalUnits: number;
    unitsDelta: number;
    score: number;
    scoreDelta: number;
    noteTitle: string;
    noteBody: string;
    eq: number[];
  }
> = {
  all: {
    rentCollected: 148000,
    rentDelta: 0.124,
    utilityBilled: 38420,
    utilityDelta: 0.082,
    targetShare: 0.89,
    targetDelta: 0.045,
    settledUnits: 11,
    totalUnits: 12,
    unitsDelta: 0.083,
    score: 89,
    scoreDelta: 4,
    noteTitle: "Ahead of monthly target",
    noteBody:
      "UPI QR bills reduced pending carry-forwards by 34% across both properties.",
    eq: [0.46, 0.58, 0.52, 0.72, 0.65, 0.8, 0.71, 0.88, 0.76, 0.94],
  },
  sunrise: {
    rentCollected: 94500,
    rentDelta: 0.141,
    utilityBilled: 23850,
    utilityDelta: 0.095,
    targetShare: 0.92,
    targetDelta: 0.06,
    settledUnits: 7,
    totalUnits: 7,
    unitsDelta: 0.12,
    score: 92,
    scoreDelta: 6,
    noteTitle: "100% units active on UPI QR",
    noteBody:
      "Mid-month partial payments auto-subtracted before bulk WhatsApp reminders.",
    eq: [0.5, 0.62, 0.58, 0.78, 0.72, 0.86, 0.79, 0.92, 0.85, 0.98],
  },
  metro: {
    rentCollected: 53500,
    rentDelta: 0.092,
    utilityBilled: 14570,
    utilityDelta: 0.056,
    targetShare: 0.84,
    targetDelta: 0.021,
    settledUnits: 4,
    totalUnits: 5,
    unitsDelta: 0.04,
    score: 84,
    scoreDelta: 2,
    noteTitle: "1 shop awaiting UPI settlement",
    noteBody:
      "Shop #104 received excess credit adjustment; monthly rent stays strictly private.",
    eq: [0.4, 0.52, 0.48, 0.64, 0.6, 0.72, 0.66, 0.8, 0.72, 0.86],
  },
};

const formatRupees = (n: number) =>
  `₹${Math.round(n).toLocaleString("en-IN")}`;

const formatRupeesK = (n: number) => {
  const k = n / 1000;
  return `₹${k >= 100 ? Math.round(k) : k.toFixed(1)}k`;
};

const fillY = (v: number, max: number) => (1 - Math.min(1, v / max)) * 100;

function computeNetUtility(bill: SampleUnitBill) {
  const energy = Math.round(bill.kwh * bill.rate);
  const gross = energy + bill.fixedAndMaint + bill.adjustmentAmount;
  return Math.max(0, gross - bill.partialPaid);
}

function useContainerWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) {
        setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

function InfoDot({ text }: { text: string }) {
  return (
    <span
      className="cb-faint inline-grid place-items-center rounded-full cursor-help"
      tabIndex={0}
      role="note"
      aria-label={text}
      title={text}
    >
      <Info size={14} aria-hidden="true" />
    </span>
  );
}

function KpiTile({
  i,
  tone,
  label,
  tip,
  value,
  format,
  delta,
  points,
  actionLabel,
  onAction,
  children,
}: {
  i: number;
  tone: "sky" | "mint" | "lemon" | "coral";
  label: string;
  tip: string;
  value: number;
  format: (n: number) => string;
  delta: number;
  points?: boolean;
  actionLabel: string;
  onAction: () => void;
  children: ReactNode;
}) {
  return (
    <m.article
      className={cn(
        "cb-tile grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5",
        `cb-${tone}`
      )}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.58, ease: CORBEL_BACK, delay: 0.16 + i * 0.07 }}
      whileHover={{ y: -3, transition: { duration: 0.35, ease: CORBEL_BACK } }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">
        {label}
        <InfoDot text={tip} />
      </h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[24px] sm:text-[26px] font-semibold leading-[1.1] tracking-[-0.025em]">
            <CorbelCount value={value} format={format} duration={1.15} delay={0.3} />
          </p>
          <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12px]">
            <CorbelDelta value={delta} points={points} />
            <span className="max-sm:hidden">vs last month</span>
          </p>
        </div>
        <div
          className="flex h-11 w-[82px] flex-none items-end justify-end max-sm:hidden"
          aria-hidden="true"
        >
          {children}
        </div>
      </div>
      <button
        type="button"
        onClick={onAction}
        className="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current cursor-pointer"
      >
        {actionLabel}
      </button>
    </m.article>
  );
}

function MiniBars({ values, delay }: { values: number[]; delay: number }) {
  const max = Math.max(...values, 1);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {values.map((v, i) => (
        <span
          key={i}
          className="cb-well relative w-[13px] overflow-hidden rounded-[5px]"
        >
          <m.span
            className="absolute inset-0 rounded-[5px]"
            style={{
              background:
                i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)",
            }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v * 0.92, max)}%` }}
            transition={{ duration: 0.95, ease: CORBEL_EXPO, delay: delay + i * 0.08 }}
          />
        </span>
      ))}
    </span>
  );
}

function Spark({ scope, delay }: { scope: PropertyScope; delay: number }) {
  const id = useId().replace(/:/g, "");
  const r = getSeries(scope, "cur");
  const pts = Array.from(
    { length: 8 },
    (_, i) => r[(CURRENT_MONTH - 7 + i + 12) % 12] ?? 0
  );
  const lo = Math.min(...pts) * 0.9;
  const hi = Math.max(...pts);
  const xy = pts.map(
    (v, i) => [4 + i * (76 / 7), 34 - ((v - lo) / Math.max(1, hi - lo)) * 28] as const
  );
  const line = xy
    .map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
  const end = xy[xy.length - 1] ?? [80, 20];

  return (
    <svg viewBox="0 0 84 40" className="h-10 w-[84px] overflow-visible" key={scope}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0.28 }} />
          <stop offset="1" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <m.path
        d={`${line} L80 40 L4 40 Z`}
        fill={`url(#${id}g)`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.75, delay: delay + 0.5 }}
      />
      <m.path
        d={line}
        fill="none"
        stroke="var(--cb-c1)"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.15, ease: CORBEL_IN_OUT, delay }}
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
        transition={{ duration: 0.45, ease: CORBEL_BACK, delay: delay + 1.0 }}
      />
    </svg>
  );
}

function MiniRing({ share, delay }: { share: number; delay: number }) {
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
          animate={{ pathLength: share }}
          transition={{ duration: 1.25, ease: CORBEL_IN_OUT, delay }}
        />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[11px] font-semibold">
        <CorbelCount
          value={share * 100}
          format={(n) => `${Math.round(n)}%`}
          duration={1.25}
          delay={delay}
        />
      </b>
    </span>
  );
}

function Equaliser({ values, delay }: { values: number[]; delay: number }) {
  return (
    <span className="flex h-[42px] items-stretch gap-[3px]">
      {values.map((v, i) => (
        <span
          key={i}
          className="cb-well relative w-[5px] overflow-hidden rounded-[3px]"
        >
          <m.span
            className="absolute inset-0 rounded-[3px]"
            style={{
              background:
                i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)",
            }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v, 1)}%` }}
            transition={{ duration: 0.85, ease: CORBEL_EXPO, delay: delay + i * 0.04 }}
          />
        </span>
      ))}
    </span>
  );
}

function CollectionLensChart({ scope }: { scope: PropertyScope }) {
  const [year, setYear] = useState<"cur" | "prev">("cur");
  const [pinned, setPinned] = useState(CURRENT_MONTH);
  const [shown, setShown] = useState(CURRENT_MONTH);
  const [capKey, setCapKey] = useState(0);
  const [entered, setEntered] = useState(false);
  const [plotRef, plot] = useContainerWidth<HTMLDivElement>();
  const colsRef = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion();

  useEffect(() => {
    const t = window.setTimeout(() => setEntered(true), reduce ? 0 : 1200);
    return () => window.clearTimeout(t);
  }, [reduce]);

  const data = getSeries(scope, year);
  const prev = getSeries(scope, "prev");
  const cur = getSeries(scope, "cur");
  const max = getAxisMax(scope);
  const isFc = (i: number) => year === "cur" && i > CURRENT_MONTH;
  const done = data.filter((_, i) => !isFc(i));
  const avg = done.reduce((a, b) => a + b, 0) / done.length;
  const total = done.reduce((a, b) => a + b, 0) * 1000;
  const yr = year === "cur" ? YEAR : YEAR - 1;
  const v = data[shown] ?? 0;
  const yoy =
    year === "cur"
      ? ((cur[shown] ?? 0) - (prev[shown] ?? 1)) / (prev[shown] ?? 1)
      : null;

  const H = plot.h || 230;
  const barTop = (H * fillY(v, max)) / 100;
  const tipY = Math.max(-10, barTop - 96 - 14);

  const nearest = (clientX: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width) return shown;
    return Math.max(
      0,
      Math.min(11, Math.floor(((clientX - box.left) / box.width) * 12))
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
              ? 11
              : -1;
    if (n < 0 || n > 11) return;
    e.preventDefault();
    setPinned(n);
    setShown(n);
    btns.current[n]?.focus();
  };

  const glide = entered
    ? { duration: 0.5, ease: CORBEL_EXPO }
    : { duration: 0.65, ease: CORBEL_EXPO, delay: 1.1 };

  return (
    <>
      <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Monthly Collection &amp; Utility Trend
          <InfoDot
            text={`Rent + utility billed each month. Nov & Dec ${YEAR} show projected cycle estimates.`}
          />
        </h2>
        <span className="cb-faint text-[12.5px] max-sm:order-3 max-sm:w-full">
          {formatRupees(total)} {year === "cur" ? "collected YTD" : `in ${YEAR - 1}`}
        </span>
        <div className="ml-auto">
          <CorbelSegmented
            small
            label="Year"
            items={[
              { id: "prev", label: String(YEAR - 1) },
              { id: "cur", label: String(YEAR) },
            ]}
            value={year}
            onChange={(y) => setYear(y as "cur" | "prev")}
          />
        </div>
      </header>

      <div className="relative pb-7">
        <div ref={plotRef} className="relative h-[230px] max-sm:h-[200px]">
          {/* Y-axis dashed rules */}
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="relative h-0 pl-12 max-sm:pl-10">
                <m.i
                  className="block origin-left border-t border-dashed border-[var(--cb-line-2)]"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{
                    duration: 1,
                    ease: CORBEL_EXPO,
                    delay: 0.4 + i * 0.05,
                  }}
                />
                <span className="cb-faint absolute left-0 -top-2 w-10 text-right text-[11px] max-sm:w-8">
                  <CorbelCount
                    value={max * (1 - i / 4)}
                    format={(n) => (n < 1 ? "₹0" : `₹${Math.round(n)}k`)}
                    duration={0.85}
                  />
                </span>
              </div>
            ))}
          </div>

          {/* Dashed average line */}
          <m.div
            className="pointer-events-none absolute left-12 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-[var(--cb-c4)] max-sm:left-10"
            initial={{ opacity: 0, y: H }}
            animate={{ opacity: 1, y: H * (1 - avg / max) }}
            transition={{
              duration: 0.9,
              ease: CORBEL_EXPO,
              delay: entered ? 0.12 : 1.0,
            }}
            aria-hidden="true"
          >
            <span className="absolute -top-[21px] right-0 rounded-md bg-[var(--cb-sea-soft)] px-[7px] py-px text-[11px] font-semibold text-[var(--cb-sea)]">
              avg {formatRupeesK(avg * 1000)}
            </span>
          </m.div>

          {/* Bars + Travelling Lens */}
          <div
            ref={colsRef}
            role="group"
            aria-label={`Monthly collection ${yr}. Hover or use arrow keys to inspect each month.`}
            className="absolute inset-y-0 left-12 right-0 grid grid-cols-12 max-sm:left-10"
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") {
                const idx = nearest(e.clientX);
                if (idx !== shown) setShown(idx);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setShown(pinned);
            }}
            onClick={(e) => {
              const idx = nearest(e.clientX);
              setPinned(idx);
              setShown(idx);
              setCapKey((k) => k + 1);
            }}
          >
            <m.div
              className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
              style={{ width: "calc(100% / 12)" }}
              initial={{ x: "0%", opacity: 0 }}
              animate={{ x: `${shown * 100}%`, opacity: 1 }}
              transition={{
                x: glide,
                opacity: { duration: 0.3, delay: entered ? 0 : 1.1 },
              }}
              aria-hidden="true"
            >
              <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                <m.span
                  className={cn(
                    "cb-lens absolute inset-0 rounded-full",
                    isFc(shown) && "is-fc"
                  )}
                  initial={{ y: "100%" }}
                  animate={{ y: `${fillY(v, max)}%` }}
                  transition={
                    entered
                      ? { duration: 0.55, ease: CORBEL_EXPO }
                      : { duration: 0.75, ease: CORBEL_EXPO, delay: 1.15 }
                  }
                >
                  <m.span
                    key={capKey}
                    className="absolute left-1/2 top-[7px] -ml-[5px] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,0.32)]"
                    initial={{ scale: capKey ? 1.8 : 1 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.55, ease: CORBEL_BACK }}
                  />
                </m.span>
              </span>
            </m.div>

            {MONTHS.map((month, i) => (
              <button
                key={month}
                ref={(el) => {
                  btns.current[i] = el;
                }}
                type="button"
                tabIndex={i === pinned ? 0 : -1}
                aria-label={`${month} ${yr}: ${formatRupeesK((data[i] ?? 0) * 1000)}${isFc(i) ? " projected" : ""}`}
                onFocus={() => setShown(i)}
                onBlur={() => setShown(pinned)}
                onKeyDown={onKey(i)}
                className="group relative flex h-full justify-center rounded-[10px] focus-visible:outline-offset-[-2px] cursor-pointer"
              >
                <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                  <m.span
                    className={cn(
                      "absolute inset-0 rounded-full",
                      isFc(i) ? "cb-hatch-fc" : "cb-hatch"
                    )}
                    initial={{ y: "100%" }}
                    animate={{ y: `${fillY(data[i] ?? 0, max)}%` }}
                    transition={{
                      duration: entered ? 0.7 : 1.0,
                      ease: CORBEL_EXPO,
                      delay: (entered ? 0.04 : 0.45) + i * (entered ? 0.025 : 0.04),
                    }}
                  />
                </span>
                <m.span
                  className={cn(
                    "absolute -bottom-[24px] text-[11px] transition-colors",
                    i === shown ? "font-semibold text-[var(--cb-text)]" : "cb-faint"
                  )}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.45 + i * 0.03 }}
                >
                  {month}
                </m.span>
              </button>
            ))}

            {/* Floating tooltip gliding with lens */}
            <m.div
              className="pointer-events-none absolute left-0 top-0 z-[3]"
              style={{ width: "calc(100% / 12)" }}
              initial={{ x: "0%", y: tipY, opacity: 0, scale: 0.92 }}
              animate={{
                x: `${shown * 100}%`,
                y: tipY,
                opacity: 1,
                scale: 1,
              }}
              transition={{
                x: glide,
                y: glide,
                opacity: { duration: 0.35, delay: entered ? 0 : 1.35 },
                scale: {
                  duration: 0.45,
                  ease: CORBEL_BACK,
                  delay: entered ? 0 : 1.35,
                },
              }}
              aria-hidden="true"
            >
              <m.div
                className="cb-tip absolute left-1/2 top-0 min-w-[170px] rounded-xl px-3 py-2.5 text-xs"
                initial={false}
                animate={{ x: `-${10 + (shown / 11) * 80}%` }}
                transition={glide}
              >
                <p className="mb-[7px] flex items-center justify-between gap-2 font-semibold">
                  <span>
                    {MONTHS[shown]} {yr}
                  </span>
                  {isFc(shown) && (
                    <em className="rounded-[5px] bg-[rgba(142,195,234,0.25)] px-1.5 py-px text-[10px] not-italic">
                      Projected
                    </em>
                  )}
                </p>
                <dl className="m-0 grid gap-1">
                  <div className="flex justify-between gap-4">
                    <dt className="opacity-70">Total</dt>
                    <dd className="m-0 font-semibold">
                      <CorbelCount
                        value={v * 1000}
                        format={formatRupees}
                        duration={0.5}
                      />
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="opacity-70">Utility Share</dt>
                    <dd className="m-0 font-semibold">
                      <CorbelCount
                        value={v * 235}
                        format={formatRupees}
                        duration={0.5}
                      />
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="opacity-70">vs last year</dt>
                    <dd
                      className={cn(
                        "m-0 font-semibold",
                        yoy === null ? "" : yoy >= 0 ? "is-up" : "is-down"
                      )}
                    >
                      {yoy === null
                        ? "—"
                        : `${yoy >= 0 ? "+" : "-"}${Math.abs(yoy * 100).toFixed(1)}%`}
                    </dd>
                  </div>
                </dl>
              </m.div>
            </m.div>
          </div>
        </div>
        <p className="sr-only" aria-live="polite">
          {MONTHS[shown]} {yr}: {formatRupees(v * 1000)} total collection
          {isFc(shown) ? " (projected)" : ""}.
        </p>
      </div>
    </>
  );
}

function UnitBillSheet({
  open,
  bill,
  onClose,
  onAdvance,
}: {
  open: boolean;
  bill: SampleUnitBill | null;
  onClose: () => void;
  onAdvance: (id: string) => void;
}) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const b = bill;
  const netPayable = b ? computeNetUtility(b) : 0;

  useEffect(() => {
    if (!b || !open) return;
    let active = true;
    const upiUri = `upi://pay?pa=propbill@upi&pn=${encodeURIComponent(
      b.propertyName
    )}&am=${netPayable}&cu=INR&tn=${encodeURIComponent(
      `${b.unitName} Dec 2026 Utility`
    )}`;
    QRCode.toDataURL(upiUri, {
      margin: 1,
      width: 140,
      color: { dark: "#14202a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [b, open, netPayable]);

  const stepIdx = b ? BILL_FLOW.indexOf(b.status) : 0;
  const nextStep = b ? BILL_FLOW[stepIdx + 1] : undefined;
  const energyCost = b ? Math.round(b.kwh * b.rate) : 0;

  return (
    <CorbelSheet
      open={open}
      onClose={onClose}
      title={b ? `${b.unitName} • ${b.tenantName}` : "Tenant Utility Bill"}
      subtitle={b ? `${b.propertyName} • Dec 2026 Shared Tenant PDF Preview` : undefined}
      footer={
        b && (
          <div className="flex w-full items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cb-up)]">
              <Lock size={13} aria-hidden="true" />
              Rent strictly hidden on PDF
            </span>
            {nextStep ? (
              <button
                type="button"
                className="cb-btn cb-btn-ink cb-btn-sm"
                onClick={() => onAdvance(b.id)}
              >
                Simulate: {BILL_STEP_LABEL[nextStep]}
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="cb-btn cb-btn-ink cb-btn-sm"
                onClick={onClose}
              >
                Done
              </button>
            )}
          </div>
        )
      }
    >
      {b && (
        <>
          {/* Status + Multi-contact WhatsApp line */}
          <div className="cb-faint flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--cb-text)]">
              <span
                className="h-2 w-2 rounded-full"
                style={{ background: BILL_DOT_COLOR[b.status] }}
                aria-hidden="true"
              />
              {BILL_STEP_LABEL[b.status]}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageCircle size={13} aria-hidden="true" />
              {b.contactsCount} WhatsApp contacts mapped
            </span>
          </div>

          {/* Animated 4-step billing lifecycle stepper */}
          <ol
            className="relative m-0 grid list-none grid-cols-4 p-0"
            aria-label={`Bill status: ${BILL_STEP_LABEL[b.status]}`}
          >
            <span
              className="cb-well absolute left-[12%] right-[12%] top-[13px] h-[3px] rounded-full"
              aria-hidden="true"
            >
              <m.span
                className="block h-full origin-left rounded-full bg-[var(--cb-primary)]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: stepIdx / 3 }}
                transition={{ duration: 0.75, ease: CORBEL_EXPO, delay: 0.2 }}
              />
            </span>
            {BILL_FLOW.map((s, i) => {
              const done = i <= stepIdx;
              return (
                <li
                  key={s}
                  className="relative grid justify-items-center gap-1.5 text-center"
                  aria-current={i === stepIdx ? "step" : undefined}
                >
                  <m.span
                    className={cn(
                      "grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold",
                      done
                        ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                        : "bg-[var(--cb-surface)] shadow-[inset_0_0_0_1.5px_var(--cb-line-2)] cb-faint"
                    )}
                    initial={false}
                    animate={{ scale: i === stepIdx ? [0.75, 1.12, 1] : 1 }}
                    transition={{
                      duration: 0.55,
                      ease: CORBEL_BACK,
                      delay: 0.2 + i * 0.06,
                    }}
                  >
                    {done ? (
                      <Check size={14} strokeWidth={2.6} aria-hidden="true" />
                    ) : (
                      i + 1
                    )}
                  </m.span>
                  <span
                    className={cn(
                      "text-[11px] leading-tight",
                      i === stepIdx ? "font-semibold" : "cb-faint"
                    )}
                  >
                    {BILL_STEP_LABEL[s]}
                  </span>
                </li>
              );
            })}
          </ol>

          {/* Privacy Firewall Callout */}
          <div className="rounded-[16px] bg-[var(--cb-up-soft)] px-3.5 py-3 text-xs flex items-start gap-2.5">
            <ShieldCheck
              size={16}
              className="shrink-0 mt-0.5 text-[var(--cb-up)]"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <div className="font-bold text-[var(--cb-up)]">
                Rent Privacy Firewall Active
              </div>
              <p className="cb-muted leading-snug">
                Landlord ledger tracks{" "}
                <strong className="text-[var(--cb-text)]">
                  {formatRupees(b.landlordMonthlyRent)}/mo
                </strong>{" "}
                rent privately—this shared tenant PDF &amp; UPI QR omit rent
                completely.
              </p>
            </div>
          </div>

          {/* Sub-meter & Adjustment Breakdown */}
          <section
            className="grid gap-2.5 border-t border-[var(--cb-line)] pt-4"
            aria-label="Utility breakdown"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold">
                Sub-Meter &amp; Adjustments
              </h3>
              <span className="font-mono text-[11px] cb-faint">
                {b.prevReading} → {b.currReading} ({b.kwh} kWh)
              </span>
            </div>
            <dl className="m-0 grid gap-2 text-[13px]">
              <div className="cb-muted flex justify-between">
                <dt>
                  Energy ({b.kwh} kWh × ₹{b.rate.toFixed(2)})
                </dt>
                <dd className="m-0 font-mono">{formatRupees(energyCost)}</dd>
              </div>
              <div className="cb-muted flex justify-between">
                <dt>Shared Fixed + Maintenance</dt>
                <dd className="m-0 font-mono">
                  {formatRupees(b.fixedAndMaint)}
                </dd>
              </div>
              <div
                className={cn(
                  "flex justify-between font-medium",
                  b.adjustmentAmount > 0
                    ? "text-[var(--cb-warn)]"
                    : b.adjustmentAmount < 0
                      ? "text-[var(--cb-up)]"
                      : "cb-muted"
                )}
              >
                <dt>{b.adjustmentLabel}</dt>
                <dd className="m-0 font-mono">
                  {b.adjustmentAmount > 0
                    ? `+${formatRupees(b.adjustmentAmount)}`
                    : b.adjustmentAmount < 0
                      ? `-${formatRupees(Math.abs(b.adjustmentAmount))}`
                      : "₹0"}
                </dd>
              </div>
              {b.partialPaid > 0 && (
                <div className="flex justify-between text-[var(--cb-up)]">
                  <dt>- Mid-Month Partial Paid</dt>
                  <dd className="m-0 font-mono">
                    -{formatRupees(b.partialPaid)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-[15px] font-bold">
                <dt>Exact UPI QR Payable</dt>
                <dd className="m-0 font-mono text-[var(--cb-primary-ink)]">
                  {formatRupees(netPayable)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Real Scannable UPI QR Card */}
          <section
            className="cb-well rounded-[18px] p-3.5 flex items-center justify-between gap-4"
            aria-label="UPI QR Code Preview"
          >
            <div className="min-w-0 space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold">
                <QrCode size={14} className="text-[var(--cb-primary)]" aria-hidden="true" />
                Pre-filled UPI QR
              </div>
              <p className="cb-muted text-[12px] leading-snug">
                Works with GPay, PhonePe, Paytm &amp; BHIM. Locked to exact
                remaining balance ({formatRupees(netPayable)}).
              </p>
            </div>
            <div className="h-[92px] w-[92px] shrink-0 rounded-xl bg-white p-1.5 shadow-xs flex items-center justify-center">
              {qrDataUrl ? (
                <Image
                  src={qrDataUrl}
                  alt={`UPI QR code for ${formatRupees(netPayable)}`}
                  width={80}
                  height={80}
                  unoptimized
                  className="h-full w-full object-contain"
                />
              ) : (
                <QrCode size={42} className="text-slate-800" aria-hidden="true" />
              )}
            </div>
          </section>
        </>
      )}
    </CorbelSheet>
  );
}

export function CorbelLandingWorkbench({
  selectedBillId,
  onSelectBill,
}: {
  selectedBillId: string | null;
  onSelectBill: (id: string | null) => void;
}) {
  const [scope, setScope] = useState<PropertyScope>("all");
  const [bills, setBills] = useState<SampleUnitBill[]>(INITIAL_SAMPLE_BILLS);
  const [lastBillId, setLastBillId] = useState<string>("unit-202");
  const kpi = SCOPE_KPI[scope];

  const openBill = (id: string | null) => {
    if (id) setLastBillId(id);
    onSelectBill(id);
  };

  const series = getSeries(scope, "cur");
  const last3 = [
    series[CURRENT_MONTH - 2] ?? 0,
    series[CURRENT_MONTH - 1] ?? 0,
    series[CURRENT_MONTH] ?? 0,
  ];

  const filteredBills = useMemo(
    () =>
      scope === "all"
        ? bills
        : bills.filter((b) => b.propertyScope === scope),
    [bills, scope]
  );

  const effectiveBillId = selectedBillId ?? lastBillId;
  const activeBill = useMemo(
    () => bills.find((b) => b.id === effectiveBillId) ?? null,
    [bills, effectiveBillId]
  );

  const advanceBill = (id: string) => {
    setBills((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const next = BILL_FLOW[BILL_FLOW.indexOf(b.status) + 1];
        return next ? { ...b, status: next } : b;
      })
    );
  };

  return (
    <section
      id="workbench"
      aria-label="Interactive PropBill preview"
      className="space-y-4"
    >
      {/* Top Scope Controls */}
      <m.div
        className="flex flex-wrap items-center justify-between gap-3"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.12 }}
      >
        <div className="max-sm:w-full max-sm:[&>div]:w-full">
          <CorbelSegmented
            tabs
            label="Property filter"
            items={SCOPES}
            value={scope}
            onChange={setScope}
          />
        </div>
        <p className="cb-faint hidden md:flex items-center gap-1.5 text-[12.5px]">
          <Clock size={14} aria-hidden="true" />
          Dec {YEAR} billing cycle · Interactive preview
        </p>
        <button
          type="button"
          className="cb-btn cb-btn-ink cb-btn-sm max-sm:w-full"
          onClick={() =>
            openBill(filteredBills[0]?.id ?? bills[0]?.id ?? null)
          }
        >
          <QrCode size={15} aria-hidden="true" />
          Preview Tenant Bill &amp; UPI QR
        </button>
      </m.div>

      <div className="@container">
        <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
          {/* 4 Pastel Bento KPI Tiles */}
          <section
            aria-label="Sample portfolio metrics"
            className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 @[760px]:grid-cols-4"
          >
            <KpiTile
              i={0}
              tone="sky"
              label="Rent Collected (Private)"
              tip="Tracked strictly in the landlord ledger—never printed on tenant utility PDFs."
              value={kpi.rentCollected}
              format={formatRupees}
              delta={kpi.rentDelta}
              actionLabel="See privacy firewall"
              onAction={() => {
                document
                  .getElementById("privacy")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <MiniBars values={last3} delay={0.35} />
            </KpiTile>

            <KpiTile
              i={1}
              tone="mint"
              label="Net Utility Billed"
              tip="Energy + shared fixed demand + maintenance + carry-forward - cash deductions."
              value={kpi.utilityBilled}
              format={formatRupees}
              delta={kpi.utilityDelta}
              actionLabel="Inspect sample QR bill"
              onAction={() =>
                openBill(filteredBills[0]?.id ?? bills[0]?.id ?? null)
              }
            >
              <Spark scope={scope} delay={0.35} />
            </KpiTile>

            <KpiTile
              i={2}
              tone="lemon"
              label="Collection Progress"
              tip="Percentage of monthly rent and utility charges settled so far."
              value={kpi.targetShare * 100}
              format={(n) => `${Math.round(n)}%`}
              delta={kpi.targetDelta}
              points
              actionLabel="See 4-step workflow"
              onAction={() => {
                document
                  .getElementById("workflow")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <MiniRing share={kpi.targetShare} delay={0.35} />
            </KpiTile>

            <KpiTile
              i={3}
              tone="coral"
              label="Units Settled"
              tip="Commercial shops, offices, and halls with cleared utility bills."
              value={kpi.settledUnits}
              format={(n) => `${Math.round(n)} / ${kpi.totalUnits}`}
              delta={kpi.unitsDelta}
              actionLabel="Open unit bill"
              onAction={() =>
                openBill(filteredBills[1]?.id ?? bills[0]?.id ?? null)
              }
            >
              <Equaliser values={kpi.eq} delay={0.35} />
            </KpiTile>
          </section>

          {/* Ocean Collection Gauge Card */}
          <CorbelLand
            i={1}
            label="Collection health score"
            className="cb-ocean col-span-12 flex flex-col p-5 max-sm:p-4 @[700px]:grid @[700px]:grid-cols-2 @[700px]:items-center @[700px]:gap-x-6 @[1100px]:col-span-4 @[1100px]:flex"
          >
            <header className="mb-3 flex min-h-8 items-center @[700px]:col-span-2">
              <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
                Collection Score
                <InfoDot text="Composite score across on-time rent, utility recovery, and settled UPI bills." />
              </h2>
            </header>
            <CorbelGauge
              score={kpi.score}
              scoreDelta={kpi.scoreDelta}
              unitLabel="of 100 points"
            />
            <div className="flex flex-col @[1100px]:contents">
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={kpi.noteTitle}
                  className="mt-4 grid gap-1"
                  aria-live="polite"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.45, ease: CORBEL_BACK }}
                >
                  <h3 className="text-sm font-semibold">{kpi.noteTitle}</h3>
                  <p className="cb-muted text-[12.5px] leading-snug">
                    {kpi.noteBody}
                  </p>
                </m.div>
              </AnimatePresence>
              <button
                type="button"
                onClick={() =>
                  openBill(filteredBills[0]?.id ?? bills[0]?.id ?? null)
                }
                className="mt-auto inline-flex items-center gap-1.5 self-start pt-3.5 text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current cursor-pointer"
              >
                Inspect live bill sheet
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </CorbelLand>

          {/* Travelling-Lens Monthly Collection Chart */}
          <CorbelLand
            i={2}
            label="Monthly collection trend"
            className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-8"
          >
            <CollectionLensChart scope={scope} />
          </CorbelLand>

          {/* Interactive Unit Ledger Table (click any row to slide open Bill + QR Sheet) */}
          <CorbelLand
            i={3}
            label="Sample tenant utility bills"
            className="cb-pane col-span-12 overflow-hidden"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cb-line)] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Zap
                  size={16}
                  className="text-[var(--cb-primary)]"
                  aria-hidden="true"
                />
                <h2 className="text-[15px] font-semibold">
                  Click any unit to inspect its Utility Split &amp; UPI QR
                </h2>
              </div>
              <span className="cb-faint text-xs">
                Showing {filteredBills.length} sample commercial units
              </span>
            </div>

            <div className="cb-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                    <th className="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3 font-semibold">
                      Unit &amp; Tenant
                    </th>
                    <th className="whitespace-nowrap border-b border-[var(--cb-line)] px-3 py-2.5 font-semibold max-md:hidden">
                      Sub-Meter
                    </th>
                    <th className="whitespace-nowrap border-b border-[var(--cb-line)] px-3 py-2.5 font-semibold max-lg:hidden">
                      Adjustment
                    </th>
                    <th className="whitespace-nowrap border-b border-[var(--cb-line)] px-3 py-2.5 font-semibold">
                      Status
                    </th>
                    <th className="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-3 pr-5 text-right font-semibold">
                      Net Utility QR
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBills.map((b) => {
                    const net = computeNetUtility(b);
                    return (
                      <tr
                        key={b.id}
                        tabIndex={0}
                        aria-label={`${b.unitName} ${b.tenantName}, ${BILL_STEP_LABEL[b.status]}, net payable ${formatRupees(net)}`}
                        onClick={() => openBill(b.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            openBill(b.id);
                          }
                        }}
                        className="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0 focus-visible:outline-offset-[-2px]"
                      >
                        <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                          <div className="font-semibold">
                            {b.unitName} · {b.tenantName}
                          </div>
                          <div className="cb-faint text-xs">
                            {b.propertyName} · {b.contactsCount} WhatsApp
                            contacts
                          </div>
                        </td>
                        <td className="cb-muted px-3 py-3 whitespace-nowrap font-mono text-xs max-md:hidden">
                          {b.prevReading} → {b.currReading} ({b.kwh} kWh)
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-xs max-lg:hidden">
                          <span
                            className={cn(
                              "font-medium",
                              b.adjustmentAmount > 0
                                ? "text-[var(--cb-warn)]"
                                : b.adjustmentAmount < 0
                                  ? "text-[var(--cb-up)]"
                                  : "cb-faint"
                            )}
                          >
                            {b.adjustmentLabel}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ background: BILL_DOT_COLOR[b.status] }}
                              aria-hidden="true"
                            />
                            {BILL_STEP_LABEL[b.status]}
                          </span>
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-2 font-mono font-bold text-[var(--cb-primary-ink)]">
                            {formatRupees(net)}
                            <FileText
                              size={14}
                              className="cb-faint"
                              aria-hidden="true"
                            />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CorbelLand>
        </div>
      </div>

      <UnitBillSheet
        open={Boolean(selectedBillId)}
        bill={activeBill}
        onClose={() => openBill(null)}
        onAdvance={advanceBill}
      />
    </section>
  );
}
