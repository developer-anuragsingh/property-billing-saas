"use client";

import { useState } from "react";
import Link from "next/link";
import { m } from "motion/react";
import {
  ArrowRight,
  ArrowRightLeft,
  Building2,
  FileText,
  Lock,
  Moon,
  Play,
  QrCode,
  ReceiptIndianRupee,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { CorbelLandingWorkbench } from "@/components/landing/corbel-landing-workbench";
import { useTheme } from "@/components/theme/theme-provider";
import {
  CORBEL_BACK,
  CORBEL_EXPO,
  CorbelLand,
  CorbelMesh,
  CorbelOdometer,
  CorbelPaletteSwitcher,
  CorbelPillTabs,
  CorbelRiseTitle,
} from "@/components/ui/corbel-primitives";

type NavSection = "overview" | "workbench" | "privacy" | "workflow";

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "workbench", label: "Live Split Preview" },
  { id: "privacy", label: "Rent Privacy" },
  { id: "workflow", label: "Workflow" },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Configure Units & Contacts",
    desc: "Set monthly rent, starting kWh reading, up to 6 WhatsApp contacts, and recurring cash deductions per unit.",
    Icon: SlidersHorizontal,
  },
  {
    step: "02",
    title: "Log Master Bill & Readings",
    desc: "Enter the monthly utility bill, shared demand charge, and each active shop or office sub-meter reading.",
    Icon: ReceiptIndianRupee,
  },
  {
    step: "03",
    title: "Auto Carry-Forward & Credit",
    desc: "Automatically pull prior pending balances or excess credits into net utility without touching monthly rent.",
    Icon: ArrowRightLeft,
  },
  {
    step: "04",
    title: "Share QR PDF & Audit Ledger",
    desc: "Generate single or bulk A4 PDFs with pre-filled UPI QR codes, send 1-click WhatsApp alerts, and track settlements.",
    Icon: QrCode,
  },
] as const;

export default function HomePage() {
  const { user, loading: authLoading } = useAuth();
  const { resolvedColorScheme, surfacePalette, toggleColorScheme } = useTheme();
  const [activeNav, setActiveNav] = useState<NavSection>("overview");
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);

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

  const scrollToSection = (section: NavSection) => {
    setActiveNav(section);
    if (section === "overview") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    document.getElementById(section)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      data-theme={resolvedColorScheme}
      data-palette={surfacePalette}
      className="cb relative isolate min-h-dvh w-full overflow-x-clip"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-[var(--cb-pill)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--cb-on-pill)]"
      >
        Skip to main content
      </a>

      <CorbelMesh fixed />

      {/* Sticky Glass Top Bar */}
      <m.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, ease: CORBEL_EXPO }}
        className="sticky top-0 z-30 border-b border-[var(--cb-line)] bg-[var(--cb-glass)] backdrop-blur-xl"
      >
        <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] group"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)] transition-transform duration-200 group-hover:scale-105">
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="grid min-w-0 leading-[1.2]">
              <b className="truncate text-[16px] font-bold tracking-[-0.02em]">
                PropBill SaaS
              </b>
              <small className="cb-muted hidden text-[11.5px] sm:block">
                Commercial Utility &amp; Rent Hub
              </small>
            </span>
          </Link>

          <div className="hidden lg:block">
            <CorbelPillTabs<NavSection>
              variant="ink"
              label="Landing sections"
              value={activeNav}
              onSelect={scrollToSection}
              items={NAV_ITEMS}
            />
          </div>

          <div className="flex items-center gap-2">
            <CorbelPaletteSwitcher className="hidden sm:inline-flex" />

            <button
              type="button"
              onClick={(e) => toggleColorScheme(e.currentTarget)}
              aria-label={
                resolvedColorScheme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              title={
                resolvedColorScheme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              className="grid h-9 w-9 place-items-center rounded-full bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-glass-3)] transition-colors cursor-pointer"
            >
              {resolvedColorScheme === "dark" ? (
                <Sun size={16} className="text-amber-400" aria-hidden="true" />
              ) : (
                <Moon size={16} aria-hidden="true" />
              )}
            </button>

            <Link
              href={primaryHref}
              className="cb-btn cb-btn-ink cb-btn-sm group"
            >
              <span>{headerCtaLabel}</span>
              <ArrowRight
                size={14}
                className="transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </m.header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[90rem] space-y-12 px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-8"
      >
        {/* Hero Section */}
        <section
          id="overview"
          aria-label="Overview"
          className="mx-auto max-w-4xl text-center space-y-6"
        >
          <m.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: CORBEL_BACK }}
            className="flex flex-wrap items-center justify-center gap-2.5"
          >
            <div className="inline-flex h-[34px] items-center gap-2 rounded-full bg-[var(--cb-mint)] pl-3 pr-3.5 text-[12.5px] font-semibold text-[#14202a] shadow-[inset_0_0_0_1px_rgba(20,32,42,0.08)]">
              <span
                className="cb-ping relative h-[7px] w-[7px] rounded-full bg-current"
                aria-hidden="true"
              />
              <CorbelOdometer value={1284} />
              <span>tenant QR bills settled · Zero rent leak</span>
            </div>
          </m.div>

          <CorbelRiseTitle
            text="Smart Sub-Meter Billing & Rent Ledgers."
            accentWord="Sub-Meter"
            className="mx-auto max-w-3xl"
          />

          <m.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.14, ease: CORBEL_EXPO }}
            className="cb-muted mx-auto max-w-2xl text-[15px] sm:text-[17px] leading-relaxed"
          >
            Split master electricity bills accurately across shops and offices,
            carry forward pending balances or deductions automatically, embed
            pre-filled UPI QR codes on PDFs, and keep rent 100% landlord-only.
          </m.p>

          <m.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: CORBEL_EXPO }}
            className="flex flex-wrap items-center justify-center gap-3 pt-1"
          >
            <Link
              href={primaryHref}
              className="cb-btn cb-btn-ink group px-5"
            >
              <span>{primaryLabel}</span>
              <ArrowRight
                size={16}
                className="transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            <Link href="/dashboard?demo=1" className="cb-btn px-5">
              <Play
                size={15}
                className="text-[var(--cb-primary)] fill-current opacity-80"
                aria-hidden="true"
              />
              Try Live Demo
            </Link>

            <button
              type="button"
              onClick={() => setSelectedBillId("unit-202")}
              className="cb-btn cb-btn-ghost px-4"
            >
              <QrCode size={16} aria-hidden="true" />
              Inspect Sample QR Sheet
            </button>
          </m.div>

          <div className="flex justify-center sm:hidden pt-1">
            <CorbelPaletteSwitcher />
          </div>
        </section>

        {/* Interactive Corbel Bento Showcase */}
        <CorbelLandingWorkbench
          selectedBillId={selectedBillId}
          onSelectBill={setSelectedBillId}
        />

        {/* Strict Rent Privacy Firewall Section */}
        <section
          id="privacy"
          aria-label="Strict rent privacy firewall"
          className="grid gap-4 lg:grid-cols-12"
        >
          <CorbelLand
            i={0}
            className="cb-pane p-6 sm:p-7 lg:col-span-5 flex flex-col justify-between gap-5"
          >
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-up-soft)] px-3 py-1 text-xs font-semibold text-[var(--cb-up)]">
                <ShieldCheck size={14} aria-hidden="true" />
                Zero Rent Leak Architecture
              </span>
              <h2 className="text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] leading-tight">
                Your monthly rent stays strictly in your ledger.
              </h2>
              <p className="cb-muted text-sm leading-relaxed">
                Cash deductions, excess credits, and carry-forward balances
                adjust only the utility share. Shared A4 PDFs and UPI QR links
                never reveal monthly rent figures to tenants or staff.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/dashboard?demo=1" className="cb-btn cb-btn-ink cb-btn-sm">
                <Play size={14} className="fill-current opacity-85" aria-hidden="true" />
                Test in Demo Sandbox
              </Link>
              <button
                type="button"
                onClick={() => setSelectedBillId("unit-301")}
                className="cb-btn cb-btn-sm"
              >
                <FileText size={14} aria-hidden="true" />
                Open Sample Tenant PDF
              </button>
            </div>
          </CorbelLand>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            <CorbelLand i={1} className="cb-pane p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-semibold text-sm">
                  <Lock size={16} className="text-[var(--cb-primary)]" aria-hidden="true" />
                  Landlord Private Ledger
                </span>
                <span className="cb-well rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                  Private
                </span>
              </div>
              <dl className="m-0 grid gap-2.5 text-xs">
                <div className="flex justify-between border-b border-[var(--cb-line)] pb-2">
                  <dt className="cb-muted">Monthly Rent</dt>
                  <dd className="m-0 font-mono font-semibold text-[var(--cb-up)]">
                    ₹24,000 · Paid (UPI)
                  </dd>
                </div>
                <div className="flex justify-between border-b border-[var(--cb-line)] pb-2">
                  <dt className="cb-muted">Utility + Deductions</dt>
                  <dd className="m-0 font-mono font-semibold">
                    ₹4,640 · Pending
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="cb-muted">Instant Privacy Mask</dt>
                  <dd className="m-0 font-semibold">One-tap blur ready</dd>
                </div>
              </dl>
            </CorbelLand>

            <CorbelLand i={2} className="cb-tile cb-mint p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-semibold text-sm">
                  <FileText size={16} aria-hidden="true" />
                  Shared Tenant PDF
                </span>
                <span className="rounded-full bg-white/60 px-2.5 py-0.5 text-[11px] font-semibold">
                  Tenant Safe
                </span>
              </div>
              <dl className="m-0 grid gap-2.5 text-xs">
                <div className="flex justify-between border-b border-[var(--cb-line)] pb-2">
                  <dt className="cb-muted">Monthly Rent</dt>
                  <dd className="m-0 font-semibold text-[var(--cb-up)]">
                    Strictly Omitted
                  </dd>
                </div>
                <div className="flex justify-between border-b border-[var(--cb-line)] pb-2">
                  <dt className="cb-muted">Net Utility Payable</dt>
                  <dd className="m-0 font-mono font-semibold">₹4,640</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="cb-muted">UPI QR Amount</dt>
                  <dd className="m-0 font-mono font-semibold">
                    ₹4,640 Pre-filled
                  </dd>
                </div>
              </dl>
            </CorbelLand>
          </div>
        </section>

        {/* 4-Step Workflow Section */}
        <section id="workflow" aria-label="Monthly billing workflow" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-semibold tracking-[-0.02em]">
                Four steps from master bill to settled UPI ledger
              </h2>
              <p className="cb-muted text-sm">
                Designed for commercial complexes, multi-shop arcades, and
                office floors.
              </p>
            </div>
            <Link href={primaryHref} className="cb-btn cb-btn-sm">
              <span>{primaryLabel}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item, idx) => (
              <CorbelLand
                key={item.step}
                i={idx}
                className="cb-pane p-5 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex w-fit rounded-full bg-[var(--cb-primary-soft)] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[var(--cb-primary-ink)]">
                    STEP {item.step}
                  </span>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--cb-well)] text-[var(--cb-primary)]">
                    <item.Icon size={15} aria-hidden="true" />
                  </span>
                </div>
                <h3 className="text-[15px] font-semibold">{item.title}</h3>
                <p className="cb-muted text-[13px] leading-relaxed">
                  {item.desc}
                </p>
              </CorbelLand>
            ))}
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[var(--cb-line)] bg-[var(--cb-glass)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold">
            <Building2
              size={15}
              className="text-[var(--cb-primary)]"
              aria-hidden="true"
            />
            <span>PropBill SaaS</span>
          </div>
          <span className="cb-muted">
            Commercial Sub-Meter Billing, Pre-filled UPI QR PDFs &amp; Private
            Rent Ledgers
          </span>
        </div>
      </footer>
    </div>
  );
}
