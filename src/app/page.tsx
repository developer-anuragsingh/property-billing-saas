"use client";

import { useState } from "react";
import Link from "next/link";
import { m } from "motion/react";
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Lock,
  Moon,
  Play,
  QrCode,
  ShieldCheck,
  Sparkles,
  Sun,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { SILK_EASE } from "@/components/motion/motion-provider";
import { useTheme } from "@/components/theme/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type WorkbenchTab = "split" | "pdf" | "privacy" | "workflow";
type ScenarioKey = "regular" | "arrears" | "deduction";

const SCENARIOS: Record<
  ScenarioKey,
  {
    chip: string;
    unitTitle: string;
    meterLine: string;
    baseAmount: string;
    adjLabel: string;
    adjValue: string;
    adjTone: string;
    netAmount: string;
  }
> = {
  regular: {
    chip: "Shop #101 (Regular)",
    unitTitle: "Shop #101 • Apex Traders",
    meterLine: "Prev 1200 → Curr 1500 (300 kWh @ ₹8.50)",
    baseAmount: "₹3,950",
    adjLabel: "Carry-Forward / Deductions",
    adjValue: "₹0",
    adjTone: "text-muted-foreground",
    netAmount: "₹3,950",
  },
  arrears: {
    chip: "Office #202 (+Pending)",
    unitTitle: "Office #202 • Bizloan Corp",
    meterLine: "Prev 2400 → Curr 2900 (500 kWh @ ₹8.50)",
    baseAmount: "₹6,250",
    adjLabel: "+ Pending Carried Fwd (Nov 2026)",
    adjValue: "+₹1,400",
    adjTone: "text-amber-600 dark:text-amber-400",
    netAmount: "₹7,650",
  },
  deduction: {
    chip: "Hall #301 (-Cash Ded.)",
    unitTitle: "Hall #301 • Ashiyana Studio",
    meterLine: "Prev 3500 → Curr 3893 (393 kWh @ ₹8.50)",
    baseAmount: "₹5,140",
    adjLabel: "- Cleaning Cash Paid (Utility Only)",
    adjValue: "-₹500",
    adjTone: "text-tone-collected",
    netAmount: "₹4,640",
  },
};

const PROOF_PILLS = [
  "Zero Rent Leak on PDFs",
  "Auto Carry-Forward & Credit",
  "Pre-filled UPI QR Code",
  "Multi-Contact WhatsApp",
] as const;

const WORKBENCH_TABS: Array<{ id: WorkbenchTab; label: string }> = [
  { id: "split", label: "1. Split Engine" },
  { id: "pdf", label: "2. PDF + QR" },
  { id: "privacy", label: "3. Rent Privacy" },
  { id: "workflow", label: "4. Workflow" },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Setup Units & Contacts",
    desc: "Configure rent, starting kWh reading, up to 6 WhatsApp contacts, and recurring cash deductions.",
  },
  {
    step: "02",
    title: "Enter Master Bill",
    desc: "Input monthly master electricity total, fixed demand, and each active unit's sub-meter reading.",
  },
  {
    step: "03",
    title: "Auto Adjustments",
    desc: "Pull prior pending balances or excess credits automatically without affecting monthly rent.",
  },
  {
    step: "04",
    title: "Share, Collect & Audit",
    desc: "Download bulk UPI QR PDFs, send 1-click WhatsApp bills, and log Rent/Elec/Maint payments.",
  },
] as const;

export default function HomePage() {
  const { user, loading: authLoading } = useAuth();
  const { resolvedColorScheme, toggleColorScheme } = useTheme();
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("split");
  const [scenarioKey, setScenarioKey] = useState<ScenarioKey>("arrears");

  const primaryHref = user ? "/dashboard" : "/login";
  const primaryLabel = authLoading
    ? "Open Workspace"
    : user
      ? "Open Dashboard"
      : "Sign In to Workspace";
  const headerCtaLabel = authLoading
    ? "Workspace"
    : user
      ? "Dashboard"
      : "Sign In";
  const scenario = SCENARIOS[scenarioKey];

  return (
    <div className="min-h-dvh lg:h-dvh flex flex-col bg-background text-foreground relative lg:overflow-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground focus:shadow-md"
      >
        Skip to main content
      </a>

      {/* Subtle architectural grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="lp-grid absolute inset-0 opacity-45" />
      </div>

      {/* Slim Header */}
      <header className="relative z-20 shrink-0 border-b border-border/75 bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs transition-transform duration-200 group-hover:scale-105">
              <Building2 className="h-4 w-4" />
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

          <div className="flex items-center gap-2.5">
            <Badge
              variant="outline"
              className="hidden sm:inline-flex border-tone-collected-accent/35 bg-tone-collected-accent/10 text-tone-collected text-[11px]"
            >
              <Lock className="mr-1 h-3 w-3" />
              Rent Hidden on Tenant PDFs
            </Badge>

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-8 w-8"
              aria-label={
                resolvedColorScheme === "dark"
                  ? "Switch to Light Mode"
                  : "Switch to Dark Mode"
              }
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

            <Link
              href={primaryHref}
              className={cn(
                buttonVariants({ size: "sm" }),
                "group h-8 px-3.5 text-xs font-semibold"
              )}
            >
              <span>{headerCtaLabel}</span>
              <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Zero-Scroll Hero Workbench */}
      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex-1 min-h-0 flex items-center"
      >
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 lg:py-4">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            {/* Left Column: Value Proposition + CTA + 4 Proof Pills */}
            <m.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: SILK_EASE }}
              className="lg:col-span-6 space-y-5"
            >
              <Badge
                variant="outline"
                className="gap-1.5 rounded-full border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Multi-Property Commercial Billing
              </Badge>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-balance">
                Smart{" "}
                <span className="text-primary">Sub-Meter Billing</span>{" "}
                &amp; Rent Ledgers.
              </h1>

              <p className="text-sm sm:text-base text-muted-foreground max-w-xl leading-relaxed">
                Split master electricity bills fairly across shops and offices, automatically carry forward pending balances or apply utility deductions, embed UPI QR codes on PDFs, and keep rent 100% landlord-only.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={primaryHref}
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "group h-10 px-5 text-sm font-semibold shadow-sm"
                  )}
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>

                <Link
                  href="/dashboard?demo=1"
                  className={cn(
                    buttonVariants({ size: "lg", variant: "secondary" }),
                    "h-10 px-4 text-sm font-semibold"
                  )}
                >
                  <Play className="mr-1.5 h-3.5 w-3.5 text-primary fill-primary/20" />
                  Try Live Demo
                </Link>

                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="h-10 px-4 text-sm font-semibold"
                  onClick={() => setActiveTab("pdf")}
                >
                  <QrCode className="mr-1.5 h-4 w-4 text-primary" />
                  Preview UPI QR PDF
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {PROOF_PILLS.map((pill) => (
                  <div
                    key={pill}
                    className="inline-flex items-center gap-2 rounded-xl border border-border/80 bg-card px-3 py-2 text-xs font-medium shadow-2xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-tone-collected shrink-0" />
                    <span className="truncate text-foreground">{pill}</span>
                  </div>
                ))}
              </div>
            </m.div>

            {/* Right Column: Interactive Tabbed Workbench Card */}
            <m.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.05, ease: SILK_EASE }}
              className="lg:col-span-6"
            >
              <div className="rounded-2xl border border-border bg-card shadow-[var(--card-shadow-hover)] overflow-hidden">
                {/* Tab Switcher */}
                <div
                  role="tablist"
                  aria-label="Product feature preview"
                  className="grid grid-cols-2 sm:grid-cols-4 gap-1 border-b border-border bg-muted/50 p-1.5"
                >
                  {WORKBENCH_TABS.map((tab) => {
                    const selected = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        id={`tab-${tab.id}`}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-controls={`panel-${tab.id}`}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          "rounded-lg px-2.5 py-2 text-xs font-semibold transition-all cursor-pointer truncate",
                          selected
                            ? "bg-card text-primary shadow-xs border border-border/70"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Tab Panels */}
                <div className="p-5 min-h-[300px] flex flex-col justify-between">
                  {activeTab === "split" && (
                    <div
                      id="panel-split"
                      role="tabpanel"
                      aria-labelledby="tab-split"
                      className="space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Zap className="h-4 w-4 text-primary" />
                          <span className="text-sm font-bold">
                            Automated Sub-Meter &amp; Adjustment Split
                          </span>
                        </div>
                        <Badge
                          variant="outline"
                          className="border-tone-collected-accent/35 bg-tone-collected-accent/10 text-tone-collected text-[11px]"
                        >
                          Exact Math
                        </Badge>
                      </div>

                      {/* Interactive scenario pills inside Tab 1 */}
                      <div className="flex flex-wrap gap-1.5">
                        {(Object.keys(SCENARIOS) as ScenarioKey[]).map((key) => {
                          const isCurrent = scenarioKey === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setScenarioKey(key)}
                              className={cn(
                                "rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                                isCurrent
                                  ? "border-primary/40 bg-primary/10 text-primary"
                                  : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {SCENARIOS[key].chip}
                            </button>
                          );
                        })}
                      </div>

                      <div className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>{scenario.unitTitle}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            Dec 2026
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-muted-foreground">
                          {scenario.meterLine}
                        </div>
                      </div>

                      <div className="rounded-xl border border-border/80 bg-background p-3.5 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            Energy + Shared Fixed + Maintenance
                          </span>
                          <span className="font-mono font-medium">
                            {scenario.baseAmount}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className={scenario.adjTone}>
                            {scenario.adjLabel}
                          </span>
                          <span className={cn("font-mono font-semibold", scenario.adjTone)}>
                            {scenario.adjValue}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-border pt-2 font-bold text-sm">
                          <span>Net Utility Payable</span>
                          <span className="font-mono text-primary">
                            {scenario.netAmount}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === "pdf" && (
                    <div
                      id="panel-pdf"
                      role="tabpanel"
                      aria-labelledby="tab-pdf"
                      className="space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <QrCode className="h-4 w-4 text-primary" />
                          <span className="text-sm font-bold">
                            Tenant Utility PDF + Scannable UPI QR
                          </span>
                        </div>
                        <Badge variant="secondary" className="text-[11px]">
                          Single &amp; Bulk A4
                        </Badge>
                      </div>

                      <div className="rounded-xl border border-border/80 bg-muted/30 p-4 flex items-center justify-between gap-4">
                        <div className="space-y-1.5 text-xs">
                          <div className="font-bold text-sm">
                            Ram Ji Complex • #1 Ashiyana Design
                          </div>
                          <div className="text-muted-foreground">
                            Energy (500 kWh) + Fixed + Maint + Carry-Fwd - Cash Ded.
                          </div>
                          <div className="font-semibold">
                            Exact Utility Payable:{" "}
                            <span className="font-mono text-primary">
                              {scenario.netAmount}
                            </span>
                          </div>
                          <div className="inline-flex items-center gap-1 text-[11px] text-tone-collected font-medium pt-0.5">
                            <Check className="h-3.5 w-3.5" />
                            Auto-subtracts mid-month partial payments on QR
                          </div>
                        </div>
                        <div className="h-20 w-20 shrink-0 rounded-xl border border-border bg-background flex flex-col items-center justify-center text-center shadow-2xs">
                          <QrCode className="h-9 w-9 text-foreground" />
                          <span className="font-mono text-[10px] font-bold text-primary mt-0.5">
                            {scenario.netAmount}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl border border-dashed border-border bg-background/70 px-3.5 py-2.5 text-xs text-muted-foreground">
                        Works with Google Pay, PhonePe, Paytm &amp; BHIM. WhatsApp 1-click alert supports up to 6 mapped tenant contacts.
                      </div>
                    </div>
                  )}

                  {activeTab === "privacy" && (
                    <div
                      id="panel-privacy"
                      role="tabpanel"
                      aria-labelledby="tab-privacy"
                      className="space-y-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-tone-collected" />
                          <span className="text-sm font-bold">
                            Strict Rent Privacy Firewall
                          </span>
                        </div>
                        <Badge
                          variant="outline"
                          className="border-tone-collected-accent/35 bg-tone-collected-accent/10 text-tone-collected text-[11px]"
                        >
                          Zero Rent Leak
                        </Badge>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 text-xs">
                        <div className="rounded-xl border border-border/80 bg-muted/35 p-3.5 space-y-2">
                          <div className="flex items-center justify-between font-bold">
                            <span className="inline-flex items-center gap-1.5">
                              <Lock className="h-3.5 w-3.5 text-primary" />
                              Landlord Ledger
                            </span>
                            <Badge variant="secondary" className="text-[10px]">
                              Private
                            </Badge>
                          </div>
                          <div className="space-y-1.5 text-[11px] text-muted-foreground">
                            <div className="flex justify-between">
                              <span>Monthly Rent</span>
                              <span className="font-mono font-semibold text-tone-collected">
                                ₹24,000 • Paid (UPI)
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Utility + Deductions</span>
                              <span className="font-mono font-semibold text-foreground">
                                ₹4,640 • Pending
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Privacy Mode</span>
                              <span className="font-semibold">Alt+H Mask Ready</span>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl border border-tone-collected-accent/35 bg-tone-collected-accent/8 p-3.5 space-y-2">
                          <div className="flex items-center justify-between font-bold">
                            <span className="inline-flex items-center gap-1.5">
                              <FileText className="h-3.5 w-3.5 text-tone-collected" />
                              Shared Tenant PDF
                            </span>
                            <Badge
                              variant="outline"
                              className="text-[10px] border-tone-collected-accent/40 text-tone-collected"
                            >
                              Shared
                            </Badge>
                          </div>
                          <div className="space-y-1.5 text-[11px] text-muted-foreground">
                            <div className="flex justify-between">
                              <span>Monthly Rent</span>
                              <span className="font-semibold text-tone-collected">
                                Strictly Omitted
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>Net Utility Payable</span>
                              <span className="font-mono font-semibold text-foreground">
                                ₹4,640
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>UPI QR Amount</span>
                              <span className="font-mono font-semibold text-primary">
                                ₹4,640 Pre-filled
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-muted-foreground">
                        Deductions apply exclusively to utility charges—never monthly rent—with full Firestore `landlordId` isolation.
                      </p>
                    </div>
                  )}

                  {activeTab === "workflow" && (
                    <div
                      id="panel-workflow"
                      role="tabpanel"
                      aria-labelledby="tab-workflow"
                      className="space-y-3"
                    >
                      <div className="text-sm font-bold">
                        4-Step Monthly Billing Cycle
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        {WORKFLOW_STEPS.map((item) => (
                          <div
                            key={item.step}
                            className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/12 text-primary">
                                STEP {item.step}
                              </span>
                            </div>
                            <div className="font-semibold text-foreground">
                              {item.title}
                            </div>
                            <p className="text-[11px] text-muted-foreground leading-snug">
                              {item.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-3 mt-3 border-t border-border/70 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>14 Themes • ⌘K Command Palette • Multi-Year CSV</span>
                    <span className="font-medium text-foreground">
                      Firestore Secured
                    </span>
                  </div>
                </div>
              </div>
            </m.div>
          </div>
        </div>
      </main>

      {/* Slim Single-Line Footer */}
      <footer className="relative z-10 shrink-0 border-t border-border/75 bg-card/70">
        <div className="mx-auto flex h-11 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Building2 className="h-3.5 w-3.5 text-primary" />
            <span>PropBill SaaS</span>
          </div>
          <span className="truncate">
            Commercial Sub-Meter Billing, UPI QR PDFs &amp; Private Rent Ledgers
          </span>
        </div>
      </footer>
    </div>
  );
}
