"use client";

import Link from "next/link";
import { type CSSProperties } from "react";
import { m } from "motion/react";
import {
  ArrowRight,
  Building2,
  CalendarRange,
  Check,
  CheckCircle2,
  Cpu,
  FileText,
  Layers,
  Lock,
  MessageCircle,
  Moon,
  Palette,
  QrCode,
  Receipt,
  ShieldCheck,
  Sparkles,
  Sun,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { SILK_EASE } from "@/components/motion/motion-provider";
import { useTheme } from "@/components/theme/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCursorTorch, useScrollSpotlight } from "@/lib/use-scroll-spotlight";

const BACKDROP_STREAMS = [
  { left: "6%", height: "110px", duration: "7.8s", delay: "0s" },
  { left: "15%", height: "155px", duration: "9.4s", delay: "-3.1s" },
  { left: "24%", height: "95px", duration: "6.9s", delay: "-1.2s" },
  { left: "34%", height: "145px", duration: "8.6s", delay: "-4.8s" },
  { left: "46%", height: "120px", duration: "7.4s", delay: "-2.3s" },
  { left: "58%", height: "170px", duration: "10.2s", delay: "-5.5s" },
  { left: "69%", height: "105px", duration: "7.1s", delay: "-0.7s" },
  { left: "79%", height: "150px", duration: "9.1s", delay: "-3.9s" },
  { left: "88%", height: "125px", duration: "8.2s", delay: "-1.9s" },
  { left: "95%", height: "95px", duration: "6.7s", delay: "-4.4s" },
];

const FEATURE_CARDS = [
  {
    icon: Zap,
    title: "Automated Sub-Meter Splitting",
    desc: "Deducts fixed demand from the master bill, computes the live ₹/kWh rate, and splits shared charges evenly across active units.",
    tone: "var(--primary)",
    tag: "Exact Math",
  },
  {
    icon: Lock,
    title: "Strict Rent Privacy Firewall",
    desc: "Monthly rent stays 100% landlord-only. Tenant PDFs and WhatsApp bills strictly include electricity and maintenance charges.",
    tone: "var(--tone-collected-accent)",
    tag: "Zero Rent Leak",
  },
  {
    icon: QrCode,
    title: "Scannable UPI QR on Every PDF",
    desc: "Save your UPI ID once per property to embed an exact-amount QR code on single and bulk A4 PDFs for GPay, PhonePe, and BHIM.",
    tone: "var(--tone-outstanding-accent)",
    tag: "Instant Pay",
  },
  {
    icon: MessageCircle,
    title: "1-Click WhatsApp + Payment Audit",
    desc: "Launch pre-filled WhatsApp bill alerts in one tap and stamp Rent, Electricity, or Maintenance as Paid with date & mode (UPI/Cash/Bank).",
    tone: "var(--tone-collected-accent)",
    tag: "Audit Trail",
  },
  {
    icon: CalendarRange,
    title: "Multi-Year Tenant Summary",
    desc: "Track component-level dues across 3M, 6M, 1Y, 2Y, 5Y, or All Time across single or all active properties, plus accountant CSV exports.",
    tone: "var(--primary)",
    tag: "Cross-Property",
  },
  {
    icon: Palette,
    title: "14 Designer Themes + Privacy Mode",
    desc: "Switch palettes or auto-rotate themes in Theme Studio, use Alt+H to mask all currency figures in public, and jump anywhere via Cmd+K.",
    tone: "var(--tone-outstanding-accent)",
    tag: "Alt+H • ⌘K",
  },
] as const;

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Add Properties & Units",
    desc: "Set property maintenance fee, UPI QR ID, tenant WhatsApp number, lease dates, and starting kWh reading.",
  },
  {
    step: "02",
    title: "Enter Master Bill",
    desc: "Input monthly master electricity total, fixed demand, and each active shop's current sub-meter reading.",
  },
  {
    step: "03",
    title: "Verify Split & Generate",
    desc: "Preview per-unit kWh, effective rate, and total dues before batch-saving invoices and rolling meter forward.",
  },
  {
    step: "04",
    title: "Share PDF, QR & Collect",
    desc: "Download bulk PDFs with UPI QR codes, send 1-click WhatsApp reminders, and record UPI/Cash payments.",
  },
] as const;

export default function HomePage() {
  const { user, loading } = useAuth();
  const { resolvedColorScheme, toggleColorScheme } = useTheme();
  const { onPointerMove, onPointerLeave } = useCursorTorch();
  const { setCardRef, setMeshRef } = useScrollSpotlight(6, 260);

  const primaryHref = user ? "/dashboard" : "/login";
  const primaryLabel = user ? "Open Dashboard" : "Sign In to Workspace";

  return (
    <div className="min-h-screen bg-background text-foreground relative overflow-x-hidden">
      {/* Battery-friendly subtle ambient backdrop streaks + grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="lp-grid absolute inset-0 opacity-65" />
        <div className="absolute -top-32 right-[12%] h-96 w-96 rounded-full bg-primary/14 blur-3xl" />
        <div className="absolute top-[42%] -left-24 h-80 w-80 rounded-full bg-tone-collected-accent/10 blur-3xl" />
        {BACKDROP_STREAMS.map((s, idx) => (
          <span
            key={idx}
            className="backdrop-stream absolute top-0 w-px bg-gradient-to-b from-transparent via-primary/40 to-transparent"
            style={
              {
                left: s.left,
                height: s.height,
                "--stream-duration": s.duration,
                "--stream-delay": s.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>

      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-3">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform duration-300 group-hover:scale-105">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight block leading-tight">
                PropBill SaaS
              </span>
              <span className="text-[11px] text-muted-foreground block leading-tight">
                Commercial Utility &amp; Rent Hub
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-muted-foreground">
            <a href="#features" className="hover:text-foreground transition-colors">
              Features
            </a>
            <a href="#how" className="hover:text-foreground transition-colors">
              How It Works
            </a>
            <a href="#privacy-upi" className="hover:text-foreground transition-colors">
              UPI &amp; Privacy
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              title={
                resolvedColorScheme === "dark"
                  ? "Switch to Light Mode"
                  : "Switch to Dark Mode"
              }
              onClick={toggleColorScheme}
            >
              {resolvedColorScheme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-primary" />
              )}
            </Button>

            <Link href={primaryHref}>
              <Button size="sm" className="cta-sheen group">
                <span>{loading ? "Loading..." : user ? "Dashboard" : "Sign In"}</span>
                <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-24">
        {/* 1. HERO SECTION */}
        <section className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <m.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: SILK_EASE }}
            className="lg:col-span-7 space-y-6"
          >
            <Badge
              variant="outline"
              className="gap-1.5 rounded-full border-primary/30 bg-primary/8 px-3 py-1 text-xs font-semibold text-primary"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Multi-Property Commercial Billing Platform
            </Badge>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
              Smart{" "}
              <span className="bg-gradient-to-r from-primary via-tone-collected-accent to-primary bg-clip-text text-transparent">
                Sub-Meter Billing
              </span>{" "}
              &amp; Rent Ledgers.
            </h1>

            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl leading-relaxed">
              Split master electricity bills fairly across shops and offices in seconds,
              embed scannable UPI QR codes on tenant PDFs, send 1-click WhatsApp
              reminders, and keep internal rent strictly landlord-only.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href={primaryHref}>
                <Button size="lg" className="cta-sheen group h-11 px-6 text-sm font-semibold">
                  <span>{primaryLabel}</span>
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Button>
              </Link>
              <a href="#how">
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="h-11 px-5 text-sm font-semibold"
                >
                  See How It Works
                </Button>
              </a>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 text-xs text-muted-foreground">
              {[
                "Rent Hidden on PDFs",
                "UPI QR Invoices",
                "1-Click WhatsApp",
                "Multi-Year Summary",
              ].map((pill) => (
                <div
                  key={pill}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-card/75 px-2.5 py-2 backdrop-blur-xs"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-tone-collected shrink-0" />
                  <span className="truncate font-medium text-foreground/90">{pill}</span>
                </div>
              ))}
            </div>
          </m.div>

          {/* Right Hero Visual: 3-Layer Floating Architecture Stack */}
          <m.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: SILK_EASE }}
            className="lg:col-span-5 relative"
          >
            <div className="space-y-3.5 relative">
              {/* Layer 1 */}
              <div
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
                style={
                  {
                    "--glow": "var(--primary)",
                    "--torch-color": "var(--primary)",
                    "--float-duration": "6.5s",
                    "--float-delay": "0s",
                  } as CSSProperties
                }
                className="lp-float edge-spotlight cursor-torch rounded-2xl border border-border/80 bg-card/90 p-4 backdrop-blur-md shadow-[var(--card-shadow)] relative overflow-hidden"
              >
                <div className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-20 w-28 text-primary opacity-35" />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                      <Layers className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">1. Master Utility Input</div>
                      <div className="text-[11px] text-muted-foreground">
                        Master Bill ₹25,000 • Fixed ₹3,000
                      </div>
                    </div>
                  </div>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    Dec 2026
                  </Badge>
                </div>
              </div>

              {/* Layer 2 */}
              <div
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
                style={
                  {
                    "--glow": "var(--tone-collected-accent)",
                    "--torch-color": "var(--tone-collected-accent)",
                    "--float-duration": "7.2s",
                    "--float-delay": "-1.8s",
                  } as CSSProperties
                }
                className="lp-float edge-spotlight cursor-torch rounded-2xl border border-border/80 bg-card/90 p-4 backdrop-blur-md shadow-[var(--card-shadow)] relative overflow-hidden sm:ml-4"
              >
                <div className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-20 w-28 text-tone-collected-accent opacity-35" />
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-collected-accent/15 text-tone-collected">
                      <Cpu className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold">2. Dynamic kWh Engine</div>
                      <div className="text-[11px] text-muted-foreground">
                        ₹8.50/kWh • Equal Fixed Share + Maint.
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-tone-collected">
                    14 Units
                  </span>
                </div>
              </div>

              {/* Layer 3 */}
              <div
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
                style={
                  {
                    "--glow": "var(--tone-outstanding-accent)",
                    "--torch-color": "var(--tone-outstanding-accent)",
                    "--float-duration": "6.8s",
                    "--float-delay": "-3.2s",
                  } as CSSProperties
                }
                className="lp-float edge-spotlight cursor-torch rounded-2xl border border-border/80 bg-card/95 p-4 backdrop-blur-md shadow-[var(--card-shadow-hover)] relative overflow-hidden sm:ml-8"
              >
                <div className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-20 w-28 text-tone-outstanding-accent opacity-35" />
                <div className="relative z-10 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-tone-outstanding-accent/15 text-tone-outstanding">
                        <QrCode className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold">3. Tenant PDF + UPI QR</div>
                        <div className="text-[11px] text-muted-foreground">
                          Shop #101 • Utility ₹6,500 • WhatsApp Ready
                        </div>
                      </div>
                    </div>
                    <Badge variant="outline" className="text-[10px] border-tone-collected-accent/40 text-tone-collected">
                      Rent Protected
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-[11px]">
                    <span className="text-muted-foreground">Landlord Internal Rent</span>
                    <span className="font-mono font-semibold text-foreground">
                      ₹ ••••• (Hidden on PDF)
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </m.div>
        </section>

        {/* 2. FEATURES BENTO GRID (Combo 1 Scroll Spotlight + Cursor Torch) */}
        <section id="features" className="space-y-6">
          <div className="space-y-2 max-w-2xl">
            <Badge variant="secondary" className="text-xs">
              Built for Commercial Landlords
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Everything required to bill, collect, and audit commercial spaces.
            </h2>
            <p className="text-sm text-muted-foreground">
              Hover any card for the cursor spotlight or scroll smoothly to see the top hairline beam glide across the grid.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURE_CARDS.map((card, idx) => {
              const Icon = card.icon;
              return (
                <m.div
                  key={card.title}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.36,
                    delay: idx * 0.04,
                    ease: SILK_EASE,
                  }}
                >
                  <div
                    ref={setCardRef(idx)}
                    onPointerMove={onPointerMove}
                    onPointerLeave={onPointerLeave}
                    style={
                      {
                        "--glow": card.tone,
                        "--torch-color": card.tone,
                      } as CSSProperties
                    }
                    className="edge-spotlight cursor-torch h-full rounded-2xl border border-border/80 bg-card/90 p-5 shadow-[var(--card-shadow)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[var(--card-shadow-hover)] relative overflow-hidden"
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl opacity-15"
                      style={{ backgroundColor: card.tone }}
                    />
                    <div
                      ref={setMeshRef(idx)}
                      aria-hidden="true"
                      className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 opacity-35"
                      style={{ color: card.tone }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                      style={{
                        background: `linear-gradient(90deg, transparent calc(var(--beam-center, 88%) - 26%), ${card.tone} var(--beam-center, 88%), transparent calc(var(--beam-center, 88%) + 20%))`,
                      }}
                    />

                    <div className="relative z-10 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/60 bg-muted/40"
                          style={{ color: card.tone }}
                        >
                          <Icon className="h-4.5 w-4.5" />
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {card.tag}
                        </Badge>
                      </div>
                      <h3 className="text-base font-bold tracking-tight">
                        {card.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                  </div>
                </m.div>
              );
            })}
          </div>
        </section>

        {/* 3. HOW IT WORKS */}
        <section id="how" className="space-y-6">
          <div className="space-y-2 max-w-2xl">
            <Badge variant="secondary" className="text-xs">
              4-Step Monthly Cycle
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              From master electricity bill to paid UPI receipts in minutes.
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((s) => (
              <div
                key={s.step}
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
                style={{ "--torch-color": "var(--primary)" } as CSSProperties}
                className="cursor-torch rounded-2xl border border-border/80 bg-card/90 p-5 shadow-[var(--card-shadow)] transition-transform duration-200 hover:-translate-y-1 relative overflow-hidden space-y-3"
              >
                <div className="relative z-10 flex items-center justify-between">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-primary/12 text-primary">
                    STEP {s.step}
                  </span>
                  <Receipt className="h-4 w-4 text-muted-foreground" />
                </div>
                <h3 className="relative z-10 text-sm sm:text-base font-bold">
                  {s.title}
                </h3>
                <p className="relative z-10 text-xs text-muted-foreground leading-relaxed">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. PRIVACY & UPI ISOLATION SHOWCASE */}
        <section
          id="privacy-upi"
          className="rounded-2xl border border-border/80 bg-card/85 p-6 sm:p-8 shadow-[var(--card-shadow)] relative overflow-hidden"
        >
          <div className="grid gap-6 lg:grid-cols-2 lg:items-center">
            <div className="space-y-3">
              <Badge
                variant="outline"
                className="border-tone-collected-accent/35 bg-tone-collected-accent/10 text-tone-collected text-xs"
              >
                Landlord-Grade Separation
              </Badge>
              <h2 className="text-2xl font-bold tracking-tight">
                What you track vs. what your tenant receives.
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                PropBill keeps internal monthly rent completely isolated from exported PDF
                invoices and WhatsApp utility alerts, while recording exact payment dates
                and modes (UPI, Cash, Bank, Cheque) in your ledger.
              </p>
              <div className="space-y-2 pt-1 text-xs">
                {[
                  "Firestore rules isolate every building strictly by landlordId",
                  "Sequential month lock prevents accidental out-of-order billing gaps",
                  "Legacy V20 JSON backup importer migrates historical spaces & invoices",
                ].map((pt) => (
                  <div key={pt} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-tone-collected shrink-0" />
                    <span>{pt}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
                style={{ "--torch-color": "var(--primary)" } as CSSProperties}
                className="cursor-torch rounded-xl border border-border/80 bg-muted/35 p-4 space-y-2.5 relative overflow-hidden"
              >
                <div className="relative z-10 flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    Landlord Ledger
                  </span>
                  <Badge variant="secondary" className="text-[10px]">
                    Private
                  </Badge>
                </div>
                <div className="relative z-10 space-y-1.5 text-[11px] text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Monthly Rent</span>
                    <span className="font-mono font-semibold text-tone-collected">
                      ₹45,000 • Paid (UPI)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Electricity + Maint</span>
                    <span className="font-mono font-semibold text-foreground">
                      ₹6,500 • Pending
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>WhatsApp Link</span>
                    <span className="text-tone-collected font-semibold">wa.me Ready</span>
                  </div>
                </div>
              </div>

              <div
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
                style={{ "--torch-color": "var(--tone-collected-accent)" } as CSSProperties}
                className="cursor-torch rounded-xl border border-tone-collected-accent/30 bg-tone-collected-accent/5 p-4 space-y-2.5 relative overflow-hidden"
              >
                <div className="relative z-10 flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-tone-collected" />
                    Tenant Utility PDF
                  </span>
                  <Badge variant="outline" className="text-[10px] border-tone-collected-accent/35 text-tone-collected">
                    Shared
                  </Badge>
                </div>
                <div className="relative z-10 space-y-1.5 text-[11px] text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Units Consumed</span>
                    <span className="font-mono font-semibold text-foreground">
                      500 kWh
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Utility + Maintenance</span>
                    <span className="font-mono font-semibold text-foreground">
                      ₹6,500
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Monthly Rent</span>
                    <span className="font-semibold text-tone-collected">Omitted</span>
                  </div>
                  <div className="flex justify-between">
                    <span>UPI QR Code</span>
                    <span className="font-semibold text-primary">₹6,500 Pre-filled</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. BOTTOM CTA PANEL */}
        <section
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          style={
            {
              "--glow": "var(--primary)",
              "--torch-color": "var(--primary)",
            } as CSSProperties
          }
          className="edge-spotlight cursor-torch rounded-2xl border border-border/80 bg-card/90 px-6 py-10 sm:py-12 text-center shadow-[var(--card-shadow)] relative overflow-hidden"
        >
          <div className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-28 w-44 text-primary opacity-35" />
          <div className="relative z-10 max-w-xl mx-auto space-y-4">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Ready to streamline your commercial property billing?
            </h2>
            <p className="text-sm text-muted-foreground">
              Manage properties, sub-meters, UPI QR invoices, WhatsApp reminders, and multi-year rent ledgers from one unified workspace.
            </p>
            <div className="pt-2">
              <Link href={primaryHref}>
                <Button size="lg" className="cta-sheen group h-11 px-7 text-sm font-semibold">
                  <span>{primaryLabel}</span>
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border/70 bg-card/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Building2 className="h-4 w-4 text-primary" />
            <span>PropBill SaaS</span>
          </div>
          <span>Commercial Property Sub-Meter Billing &amp; Rent Ledger</span>
        </div>
      </footer>
    </div>
  );
}
