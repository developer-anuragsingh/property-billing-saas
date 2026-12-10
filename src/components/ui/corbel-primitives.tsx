"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  animate,
  m,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { ArrowUp, X } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { CORBEL_PALETTES, type CorbelPalette } from "@/lib/themes";
import { cn } from "@/lib/utils";

export const CORBEL_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const CORBEL_IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
export const CORBEL_BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function CorbelMesh({ fixed = true }: { fixed?: boolean }) {
  return (
    <div
      className={cn(
        "cb-mesh pointer-events-none inset-0 -z-10 overflow-hidden",
        fixed ? "fixed" : "absolute"
      )}
      aria-hidden="true"
    >
      <i />
      <i />
      <i />
    </div>
  );
}

/** Counts smoothly to its target value through a formatter. */
export function CorbelCount({
  value,
  format,
  duration = 1.15,
  delay = 0,
  className,
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));

  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, {
      duration,
      delay,
      ease: [0.33, 1, 0.68, 1],
    });
    return () => controls.stop();
  }, [value, duration, delay, reduce, mv]);

  return <m.span className={className}>{text}</m.span>;
}

export function CorbelDelta({
  value,
  points = false,
}: {
  value: number;
  points?: boolean;
}) {
  const down = value < 0;
  const txt = points
    ? `${Math.abs(value * 100).toFixed(1)} pt`
    : `${Math.abs(value * 100).toFixed(1)}%`;

  return (
    <span className={cn("cb-delta", down && "is-down")}>
      <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
      <span className="sr-only">{down ? "down " : "up "}</span>
      {txt}
    </span>
  );
}

/** Equal-column segmented pill control where the active indicator slides along X. */
export function CorbelSegmented<T extends string>({
  items,
  value,
  onChange,
  label,
  small = false,
  tabs = false,
  counts,
}: {
  items: { id: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
  tabs?: boolean;
  counts?: Partial<Record<T, number>>;
}) {
  const activeIdx = Math.max(
    0,
    items.findIndex((item) => item.id === value)
  );

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const nextIdx =
      (activeIdx + (e.key === "ArrowRight" ? 1 : items.length - 1)) %
      items.length;
    const next = items[nextIdx];
    if (!next) return;
    onChange(next.id);
    const btn = e.currentTarget.querySelectorAll("button")[nextIdx];
    btn?.focus();
  };

  return (
    <div
      role={tabs ? "tablist" : "group"}
      aria-label={label}
      onKeyDown={onKey}
      className="cb-well relative inline-grid auto-cols-fr grid-flow-col rounded-full p-[3px]"
    >
      <span
        className="pointer-events-none absolute inset-y-[3px] left-[3px]"
        style={{ width: `calc((100% - 6px) / ${items.length})` }}
        aria-hidden="true"
      >
        <m.span
          className="block h-full rounded-full bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,0.1)] dark:bg-white/15"
          initial={false}
          animate={{ x: `${activeIdx * 100}%` }}
          transition={{ duration: 0.5, ease: CORBEL_EXPO }}
        />
      </span>
      {items.map((item) => {
        const selected = item.id === value;
        const n = counts?.[item.id];
        return (
          <button
            key={item.id}
            type="button"
            role={tabs ? "tab" : undefined}
            aria-selected={tabs ? selected : undefined}
            aria-pressed={tabs ? undefined : selected}
            tabIndex={tabs && !selected ? -1 : 0}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors cursor-pointer",
              small
                ? "h-7 px-[11px] text-xs"
                : "h-8 px-3.5 text-[12.5px]",
              selected ? "text-[var(--cb-text)]" : "cb-muted hover:text-[var(--cb-text)]"
            )}
          >
            {item.icon}
            {item.label}
            {n !== undefined && (
              <span
                className={cn(
                  "min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-[18px] transition-colors",
                  selected
                    ? "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]"
                    : "cb-well cb-faint"
                )}
              >
                {n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface CorbelPillItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  trail?: ReactNode;
  attrs?: ButtonHTMLAttributes<HTMLButtonElement>;
}

/** Stretchable clip-path pill tabs whose leading & trailing edges glide independently. */
export function CorbelPillTabs<T extends string>({
  items,
  value,
  onSelect,
  label,
  variant = "ink",
}: {
  items: CorbelPillItem<T>[];
  value: T | null;
  onSelect: (v: T) => void;
  label: string;
  variant?: "ink" | "glass";
}) {
  const track = useRef<HTMLDivElement>(null);
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const clip = useTransform(
    [l, r, t, b],
    ([a, c, d, e]) => `inset(${d}px ${c}px ${e}px ${a}px round 999px)`
  );
  const prev = useRef<[number, number] | null>(null);
  const reduce = useReducedMotion();

  const place = useCallback(
    (animated: boolean) => {
      const box = track.current;
      if (!box) return;
      const el = value
        ? box.querySelector<HTMLElement>(`[data-tab="${value}"]`)
        : null;
      if (!el || !el.offsetWidth) {
        animate(op, 0, { duration: 0.2 });
        prev.current = null;
        return;
      }
      const W = box.scrollWidth;
      const H = box.offsetHeight;
      const L0 = el.offsetLeft;
      const R0 = W - (el.offsetLeft + el.offsetWidth);
      t.set(el.offsetTop);
      b.set(H - (el.offsetTop + el.offsetHeight));
      const p = prev.current;
      prev.current = [L0, R0];

      if (!animated || reduce || !p) {
        l.set(L0);
        r.set(R0);
        animate(op, 1, { duration: p || !animated ? 0 : 0.25 });
        return;
      }

      animate(op, 1, { duration: 0.2 });
      const right = L0 > p[0];
      animate(l, L0, {
        duration: right ? 0.55 : 0.36,
        ease: right ? CORBEL_IN_OUT : CORBEL_BACK,
      });
      animate(r, R0, {
        duration: right ? 0.36 : 0.55,
        ease: right ? CORBEL_BACK : CORBEL_IN_OUT,
      });
    },
    [value, reduce, l, r, t, b, op]
  );

  useLayoutEffect(() => {
    place(true);
  }, [place]);

  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [place]);

  const ink = variant === "ink";

  const renderRow = (copy: boolean) =>
    items.map((it) => {
      const active = it.id === value;
      const inner = (
        <>
          {it.label}
          {it.count !== undefined && (
            <span
              className={cn(
                "min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-4",
                copy
                  ? ink
                    ? "bg-white/20 dark:bg-black/15"
                    : "cb-well"
                  : "cb-well"
              )}
            >
              {it.count}
            </span>
          )}
          {it.trail}
        </>
      );
      const cls = cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold",
        ink ? "px-3.5 py-2 text-[13px]" : "px-3.5 py-1.5 text-[13px]"
      );
      return copy ? (
        <span key={it.id} className={cls}>
          {inner}
        </span>
      ) : (
        <button
          key={it.id}
          type="button"
          data-tab={it.id}
          aria-pressed={active}
          {...it.attrs}
          onClick={() => onSelect(it.id)}
          className={cn(
            cls,
            "relative z-[1] cursor-pointer transition-colors",
            ink
              ? active
                ? ""
                : "hover:bg-[var(--cb-well)]"
              : active
                ? ""
                : "cb-muted hover:text-[var(--cb-text)]"
          )}
        >
          {inner}
        </button>
      );
    });

  return (
    <nav
      aria-label={label}
      className={cn(
        "cb-noscroll min-w-0 max-w-full overflow-x-auto rounded-full",
        ink
          ? "bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim)] backdrop-blur-md"
          : "bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim),var(--cb-shadow)] backdrop-blur-md"
      )}
    >
      <div ref={track} className="relative flex w-max gap-0.5 p-1">
        {renderRow(false)}
        <m.span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 z-[2] flex gap-0.5 p-1",
            ink
              ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
              : "bg-[var(--cb-glass-3)] dark:bg-white/15"
          )}
          style={{ clipPath: clip, opacity: op }}
        >
          {renderRow(true)}
        </m.span>
      </div>
    </nav>
  );
}

/** Masked word-by-word rising headline. */
export function CorbelRiseTitle({
  text,
  accentWord,
  className,
}: {
  text: string;
  accentWord?: string;
  className?: string;
}) {
  const words = text.split(" ");
  let charIdx = 0;

  return (
    <h1
      aria-label={text}
      className={cn(
        "text-4xl sm:text-5xl lg:text-[52px] font-semibold leading-[1.04] tracking-[-0.03em] text-balance",
        className
      )}
    >
      {words.map((word, wi) => {
        const isAccent =
          accentWord &&
          word.toLowerCase().includes(accentWord.toLowerCase());
        return (
          <span key={`${word}-${wi}`} aria-hidden="true">
            <span
              className={cn(
                "inline-block overflow-hidden pb-[0.08em] align-top -mb-[0.08em]",
                isAccent && "text-[var(--cb-primary)]"
              )}
            >
              {[...word].map((ch, ci) => {
                const delay = charIdx++ * 0.015;
                return (
                  <m.span
                    key={ci}
                    className="inline-block"
                    initial={{ y: "110%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.72, ease: CORBEL_EXPO, delay }}
                  >
                    {ch}
                  </m.span>
                );
              })}
            </span>
            {wi < words.length - 1 ? " " : null}
          </span>
        );
      })}
    </h1>
  );
}

/** Rolling digit strip odometer. */
export function CorbelOdometer({ value }: { value: number }) {
  const formatted = Math.round(value).toLocaleString("en-IN");
  return (
    <span
      className="inline-flex h-[1.3em] overflow-hidden leading-[1.3]"
      aria-hidden="true"
    >
      {[...formatted].map((ch, i) =>
        /\d/.test(ch) ? (
          <span
            key={formatted.length - i}
            className="inline-block h-[1.3em] w-[0.62em] overflow-hidden text-center"
          >
            <m.span
              className="flex flex-col"
              initial={false}
              animate={{ y: `${-Number(ch) * 1.3}em` }}
              transition={{ duration: 0.85, ease: CORBEL_EXPO }}
            >
              {"0123456789".split("").map((d) => (
                <span key={d} className="h-[1.3em]">
                  {d}
                </span>
              ))}
            </m.span>
          </span>
        ) : (
          <span key={`sep-${formatted.length - i}`}>{ch}</span>
        )
      )}
    </span>
  );
}

/** Card entrance wrapper in reading order. */
export function CorbelLand({
  i = 0,
  className = "",
  children,
  label,
}: {
  i?: number;
  className?: string;
  children: ReactNode;
  label?: string;
}) {
  return (
    <m.section
      aria-label={label}
      className={className}
      initial={{ opacity: 0, y: 22, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.82, ease: CORBEL_EXPO, delay: 0.05 + i * 0.06 }}
    >
      {children}
    </m.section>
  );
}

const GAUGE_TICKS = 31;
const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
const GAUGE_TICK_LINES = Array.from({ length: GAUGE_TICKS }, (_, i) => {
  const a = Math.PI - (i / (GAUGE_TICKS - 1)) * Math.PI;
  const r1 = 104;
  const r2 = i % 5 === 0 ? 113 : 109;
  return {
    x1: 120 + r1 * Math.cos(a),
    y1: 125 - r1 * Math.sin(a),
    x2: 120 + r2 * Math.cos(a),
    y2: 125 - r2 * Math.sin(a),
  };
});

/** Radial animated SVG collection gauge driven by a single motion value. */
export function CorbelGauge({
  score,
  scoreDelta,
  unitLabel = "of 100%",
}: {
  score: number;
  scoreDelta: number;
  unitLabel?: string;
}) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const v = useMotionValue(0);
  const first = useRef(true);

  useEffect(() => {
    if (reduce) {
      v.set(score);
      return;
    }
    const controls = animate(v, score, {
      duration: 1.5,
      delay: first.current ? 0.35 : 0,
      ease: CORBEL_IN_OUT,
    });
    first.current = false;
    return () => controls.stop();
  }, [score, reduce, v]);

  const len = useTransform(v, (x) => x / 100);
  const kx = useTransform(
    v,
    (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI)
  );
  const ky = useTransform(
    v,
    (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI)
  );
  const txt = useTransform(v, (x) => String(Math.round(x)));
  const [lit, setLit] = useState(-1);

  useMotionValueEvent(v, "change", (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (GAUGE_TICKS - 1)) : -1;
    setLit((p) => (p === n ? p : n));
  });

  return (
    <div className="relative mx-auto mt-1 w-full max-w-[270px]">
      <svg
        viewBox="0 0 240 136"
        className="block h-auto w-full overflow-visible"
        role="img"
        aria-label={`Collection score ${score}%`}
      >
        <defs>
          <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--cb-c2)" }} />
            <stop offset=".55" style={{ stopColor: "var(--cb-c1)" }} />
            <stop offset="1" style={{ stopColor: "var(--cb-c4)" }} />
          </linearGradient>
        </defs>
        <g>
          {GAUGE_TICK_LINES.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke="var(--cb-primary)"
              strokeWidth={2}
              strokeLinecap="round"
              style={{
                opacity: i <= lit ? 0.85 : 0.14,
                transition: "opacity .25s",
              }}
            />
          ))}
        </g>
        <path
          d={GAUGE_ARC}
          fill="none"
          stroke="var(--cb-well)"
          strokeWidth={16}
          strokeLinecap="round"
        />
        <m.path
          d={GAUGE_ARC}
          fill="none"
          stroke={`url(#${id}g)`}
          strokeWidth={16}
          strokeLinecap="round"
          style={{ pathLength: len }}
        />
        <m.circle
          r={10}
          cx={kx}
          cy={ky}
          fill="var(--cb-surface)"
          stroke="var(--cb-primary)"
          strokeWidth={3}
        />
        <m.circle r={4} cx={kx} cy={ky} fill="var(--cb-primary)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
        <p className="flex items-center gap-1.5">
          <m.b className="text-[32px] font-semibold leading-none tracking-[-0.035em]">
            {txt}
          </m.b>
          <span className={cn("cb-delta", scoreDelta < 0 && "is-down")}>
            <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
            {scoreDelta >= 0 ? "+" : "-"}
            {Math.abs(scoreDelta)}%
          </span>
        </p>
        <small className="cb-faint text-xs">{unitLabel}</small>
      </div>
    </div>
  );
}

/** Floating rounded slide-over drawer with focus management, Esc, and backdrop dismiss. */
export function CorbelSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const backFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    backFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const t = window.setTimeout(() => closeRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      backFocus.current?.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <m.div
            className="absolute inset-0 bg-[rgba(14,24,32,0.3)] backdrop-blur-[6px] dark:bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <m.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            style={{ overscrollBehavior: "contain" }}
            className="cb-float absolute bottom-3 right-3 top-3 flex w-[min(480px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] max-sm:inset-0 max-sm:w-full max-sm:rounded-none"
            initial={{ x: "105%" }}
            animate={{ x: 0 }}
            exit={{ x: "105%" }}
            transition={{ duration: 0.52, ease: CORBEL_EXPO }}
          >
            <div className="flex items-start gap-2.5 border-b border-[var(--cb-line)] px-[22px] py-4">
              <div className="min-w-0 flex-1">
                <h2
                  id={titleId}
                  className="text-[20px] font-bold tracking-[-0.02em] text-[var(--cb-text)]"
                >
                  {title}
                </h2>
                {subtitle && (
                  <p className="cb-faint mt-0.5 text-xs">{subtitle}</p>
                )}
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="cb-muted ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)] cursor-pointer"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="cb-scroll grid flex-1 content-start gap-[18px] overflow-y-auto p-[22px] text-[var(--cb-text)]">
              {children}
            </div>
            {footer && (
              <div className="flex items-center justify-end gap-2 border-t border-[var(--cb-line)] px-[22px] py-3.5 max-sm:pb-[max(14px,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Compact 4-dot palette switcher wired directly to ThemeProvider with Corbel's elastic stretch pill. */
export function CorbelPaletteSwitcher({ className }: { className?: string }) {
  const { surfacePalette, setSurfacePalette } = useTheme();
  const track = useRef<HTMLDivElement>(null);
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const clip = useTransform(
    [l, r, t, b],
    ([a, c, d, e]) => `inset(${d}px ${c}px ${e}px ${a}px round 999px)`
  );
  const prev = useRef<[number, number] | null>(null);
  const reduce = useReducedMotion();

  const place = useCallback(
    (animated: boolean) => {
      const box = track.current;
      if (!box) return;
      const el = box.querySelector<HTMLElement>(
        `[data-palette-tab="${surfacePalette}"]`
      );
      if (!el || !el.offsetWidth) {
        animate(op, 0, { duration: 0.2 });
        prev.current = null;
        return;
      }
      const W = box.scrollWidth;
      const H = box.offsetHeight;
      const L0 = el.offsetLeft;
      const R0 = W - (el.offsetLeft + el.offsetWidth);
      t.set(el.offsetTop);
      b.set(H - (el.offsetTop + el.offsetHeight));
      const p = prev.current;
      prev.current = [L0, R0];

      if (!animated || reduce || !p) {
        l.set(L0);
        r.set(R0);
        animate(op, 1, { duration: p || !animated ? 0 : 0.22 });
        return;
      }

      animate(op, 1, { duration: 0.18 });
      const right = L0 > p[0];
      animate(l, L0, {
        duration: right ? 0.55 : 0.36,
        ease: right ? CORBEL_IN_OUT : CORBEL_BACK,
      });
      animate(r, R0, {
        duration: right ? 0.36 : 0.55,
        ease: right ? CORBEL_BACK : CORBEL_IN_OUT,
      });
    },
    [surfacePalette, reduce, l, r, t, b, op]
  );

  useLayoutEffect(() => {
    place(true);
  }, [place]);

  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [place]);

  const renderRow = (copy: boolean) =>
    CORBEL_PALETTES.map((p) => {
      const active = surfacePalette === p.id;
      const inner = (
        <>
          <span
            aria-hidden="true"
            className="grid h-3.5 w-3.5 shrink-0 grid-cols-2 overflow-hidden rounded-full border border-black/15"
          >
            {p.swatches.map((color) => (
              <span key={color} style={{ backgroundColor: color }} />
            ))}
          </span>
          <span className="hidden md:inline">{p.label}</span>
        </>
      );
      const cls =
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11.5px] font-semibold";
      return copy ? (
        <span key={p.id} className={cls}>
          {inner}
        </span>
      ) : (
        <button
          key={p.id}
          type="button"
          data-palette-tab={p.id}
          aria-pressed={active}
          title={`${p.label} palette`}
          onClick={() => setSurfacePalette(p.id as CorbelPalette)}
          className={cn(
            cls,
            "relative z-[1] cursor-pointer transition-colors",
            active ? "" : "cb-muted hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"
          )}
        >
          {inner}
        </button>
      );
    });

  return (
    <div
      role="group"
      aria-label="Surface palette"
      className={cn(
        "cb-noscroll min-w-0 max-w-full overflow-x-auto rounded-full bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim)] backdrop-blur-md",
        className
      )}
    >
      <div ref={track} className="relative flex w-max items-center gap-0.5 p-1">
        {renderRow(false)}
        <m.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] flex items-center gap-0.5 bg-[var(--cb-pill)] p-1 text-[var(--cb-on-pill)]"
          style={{ clipPath: clip, opacity: op }}
        >
          {renderRow(true)}
        </m.span>
      </div>
    </div>
  );
}

/** Floating dock container with Corbel's elastic clip-path stretch pill & gliding dot.
    Stretches vertically on desktop docks and horizontally on mobile bottom docks. */
export function CorbelDockNav({
  activeId,
  fallbackId = null,
  ariaLabel = "Workspace navigation and tools",
  className,
  children,
}: {
  activeId: string | null;
  fallbackId?: string | null;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  const navRef = useRef<HTMLElement>(null);
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const dotX = useMotionValue(0);
  const dotY = useMotionValue(0);
  const dotOp = useMotionValue(0);
  const clip = useTransform(
    [l, r, t, b],
    ([a, c, d, e]) => `inset(${d}px ${c}px ${e}px ${a}px round 999px)`
  );
  const prev = useRef<{ l: number; t: number } | null>(null);
  const reduce = useReducedMotion();

  const place = useCallback(
    (animated: boolean) => {
      const nav = navRef.current;
      if (!nav) return;

      const findVisible = (id: string | null) => {
        if (!id) return null;
        const el = nav.querySelector<HTMLElement>(`[data-dock-id="${id}"]`);
        return el && el.offsetWidth > 0 && el.offsetHeight > 0 ? el : null;
      };

      const el = findVisible(activeId) ?? findVisible(fallbackId);
      if (!el) {
        animate(op, 0, { duration: 0.18 });
        animate(dotOp, 0, { duration: 0.18 });
        prev.current = null;
        return;
      }

      const W = nav.clientWidth;
      const H = nav.clientHeight;
      const L0 = el.offsetLeft;
      const T0 = el.offsetTop;
      const R0 = Math.max(0, W - (L0 + el.offsetWidth));
      const B0 = Math.max(0, H - (T0 + el.offsetHeight));
      const isVertical = H > W;

      const dx = isVertical
        ? L0 + el.offsetWidth - 7
        : L0 + el.offsetWidth / 2 - 2.5;
      const dy = isVertical
        ? T0 + el.offsetHeight / 2 - 2.5
        : T0 + el.offsetHeight - 7;

      const p = prev.current;
      prev.current = { l: L0, t: T0 };

      if (!animated || reduce || !p) {
        l.set(L0);
        r.set(R0);
        t.set(T0);
        b.set(B0);
        dotX.set(dx);
        dotY.set(dy);
        animate(op, 1, { duration: p || !animated ? 0 : 0.22 });
        animate(dotOp, 1, { duration: p || !animated ? 0 : 0.22 });
        return;
      }

      animate(op, 1, { duration: 0.18 });
      animate(dotOp, 1, { duration: 0.18 });

      if (isVertical) {
        l.set(L0);
        r.set(R0);
        const down = T0 > p.t;
        animate(t, T0, {
          duration: down ? 0.55 : 0.36,
          ease: down ? CORBEL_IN_OUT : CORBEL_BACK,
        });
        animate(b, B0, {
          duration: down ? 0.36 : 0.55,
          ease: down ? CORBEL_BACK : CORBEL_IN_OUT,
        });
      } else {
        t.set(T0);
        b.set(B0);
        const right = L0 > p.l;
        animate(l, L0, {
          duration: right ? 0.55 : 0.36,
          ease: right ? CORBEL_IN_OUT : CORBEL_BACK,
        });
        animate(r, R0, {
          duration: right ? 0.36 : 0.55,
          ease: right ? CORBEL_BACK : CORBEL_IN_OUT,
        });
      }

      animate(dotX, dx, { duration: 0.48, ease: CORBEL_EXPO });
      animate(dotY, dy, { duration: 0.48, ease: CORBEL_EXPO });
    },
    [activeId, fallbackId, reduce, l, r, t, b, op, dotX, dotY, dotOp]
  );

  useLayoutEffect(() => {
    place(true);
  }, [place]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(nav);
    return () => ro.disconnect();
  }, [place]);

  return (
    <m.nav
      ref={navRef}
      aria-label={ariaLabel}
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.55, ease: CORBEL_EXPO }}
      className={cn(
        "pointer-events-auto relative flex items-center gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,0.5)] lg:flex-col lg:p-2 dark:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,0.65)] dark:backdrop-blur-[18px]",
        className
      )}
    >
      <m.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-white/18 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]"
        style={{ clipPath: clip, opacity: op }}
      />
      <m.span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-[2] h-[5px] w-[5px] rounded-full bg-[var(--cb-mint)] shadow-[0_0_8px_rgba(167,225,202,0.55)] [:root[data-corbel-palette=mono]:not(.dark)_&]:bg-white"
        style={{ x: dotX, y: dotY, opacity: dotOp }}
      />
      {children}
    </m.nav>
  );
}
