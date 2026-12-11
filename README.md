<div align="center">

# PropBill SaaS

**Multi-property commercial sub-meter electricity billing, shared facility charges, private rent ledgers, and pre-filled UPI QR PDF invoicing.**

[![CI & Firebase Hosting Deploy](https://github.com/developer-anuragsingh/property-billing-saas/actions/workflows/ci-deploy.yml/badge.svg)](https://github.com/developer-anuragsingh/property-billing-saas/actions/workflows/ci-deploy.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat&logo=next.js)
![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat&logo=typescript&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth_%2B_Firestore-DD2C00?style=flat&logo=firebase&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-22735C?style=flat)

[Features](#core-features) · [Screenshots](#screenshots) · [Try Demo Sandbox](#interactive-demo-sandbox) · [Tech Stack](#tech-stack) · [Local Setup](#local-development) · [CI/CD & Deployment](#firebase--cicd-deployment)

</div>

---

## Overview

PropBill SaaS is built for commercial landlords and complex managers who run multi-shop arcades or office buildings. Each month, landlords enter one master utility bill and each active unit's sub-meter reading; the app distributes demand/fixed charges evenly, calculates the effective per-kWh unit rate automatically, rolls over partial payments or excess credits, and generates tenant-safe utility PDFs with pre-filled NPCI **UPI QR codes** — while keeping monthly rent strictly private inside the landlord ledger.

---

## Screenshots

### Landing Page & Live Interactive Split Preview
![PropBill SaaS Landing Page](docs/screenshots/landing-page.png)

### Landlord Workspace — Corbel Bento KPIs, Collection Score & Travelling-Lens Chart
![PropBill SaaS Dashboard Overview](docs/screenshots/dashboard-overview.png)

### Monthly Accordion Ledger & Dark Mode Workspace
<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/monthly-ledger.png" alt="Monthly Accordion Ledger with Tenant Cards" />
      <p align="center"><sub><strong>Monthly Accordion Ledger</strong> — Tenant utility vs. private internal rent tiles, deductions, and bulk exports.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/dashboard-dark.png" alt="PropBill SaaS Dark Mode Dashboard" />
      <p align="center"><sub><strong>Dark Mode & Palette Switching</strong> — Pastel, Mono, Ocean, and Sage palettes across Light and Dark modes.</sub></p>
    </td>
  </tr>
</table>

---

## Core Features

### Zero-Rent-Leak Utility Billing & Direct Owner UPI QR
- **Proportional Sub-Meter Math:** Splits `masterConsumption = masterTotal - masterFixed` across active sub-metered units (`perUnitRate = masterConsumption / totalSubUnits`) and shares fixed demand charges equally across active spaces.
- **Strict Tenant Privacy:** Generated A4 PDF invoices (`jspdf` + `html2canvas`) and WhatsApp payment reminders include **electricity, fixed share, maintenance, carry-forwards, and deductions only** — `rentAmount` is omitted from shared tenant payloads.
- **Direct-to-Owner UPI QR:** Configure each property's own `upiId` and `upiPayeeName` to embed an NPCI `upi://pay?...` QR code pre-filled with the exact remaining utility balance (compatible with Google Pay, PhonePe, Paytm, and BHIM), automatically switching to a paid receipt state once settled.

### Ledger Controls, Adjustments & Reporting
- **Carry-Forwards & Cash Deductions:** Track recurring or one-time deductions (e.g., cleaning, security, diesel) and automatically carry unpaid utility balances or excess credits into the next cycle.
- **Meter Replacement Overrides:** Unlock and adjust individual previous sub-meter readings when a faulty meter is swapped.
- **Multi-View Reporting:** Switch between **Cards**, **Table**, **Audit Matrix**, and multi-month **Tenant Summary** with Excel-ready CSV exports and single/bulk PDF generation.
- **Instant Privacy Mask (`Alt+H`):** One-tap `₹` switch in the top bar masks all financial values across dashboards and tables (`₹ •••••`) for screen-sharing or over-the-shoulder privacy.
- **Corbel Design System & Theme Studio:** Translucent frosted-glass UI powered by **Base UI**, **Tailwind CSS v4**, **Motion**, and circular View-Transition Light/Dark switches across **Pastel**, **Mono**, **Ocean**, and **Sage** palettes.

### Interactive Demo Sandbox
Visit `/dashboard?demo=1` (or click **Try Live Demo** on the landing page or login screen) to test generating monthly bills, recording partial payments, adjusting deductions, exporting PDFs, and switching themes safely in browser storage with zero sign-up required.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 16 (App Router, static export `output: "export"`), React 19, TypeScript 5 |
| **UI & Styling** | Tailwind CSS v4, `@base-ui/react`, `lucide-react`, `motion/react` |
| **Charts & QR** | Recharts, custom SVG gauges & travelling-lens charts, `qrcode` |
| **Backend & Security** | Firebase Authentication, Cloud Firestore, Firebase App Check (reCAPTCHA Enterprise), `firestore.rules` |
| **PDF & Testing** | `jspdf`, `html2canvas`, Vitest, ESLint |

---

## Project Structure

```text
├── .github/                  # CI/CD deploy workflow, Dependabot & PR/issue templates
├── docs/
│   ├── screenshots/          # README UI showcase screenshots
│   └── PROJECT_CONTEXT.md    # Domain formulas & architecture reference
├── public/                   # Static assets
├── scripts/                  # Legacy V20 migration utility (export-v20-data.mjs)
├── src/
│   ├── app/                  # Routes (/ Landing, /login, /dashboard) + Corbel CSS tokens
│   ├── components/
│   │   ├── auth/             # Auth provider, approval gate, admin approvals dialog
│   │   ├── billing/          # Monthly bill generator dialog
│   │   ├── command/          # Cmd/Ctrl+K command palette
│   │   ├── landing/          # Interactive landing workbench & live QR preview sheet
│   │   ├── ledger/           # KPI tiles, trend charts, alerts, accordion ledger & tenant summary
│   │   ├── spaces/           # Manage Properties, Spaces Directory, V20 import modals
│   │   ├── theme/            # ThemeProvider, View Transitions & Theme Studio
│   │   └── ui/               # Base UI & Corbel primitives (Dialog, ConfirmDialog, Dock, Pills)
│   ├── lib/                  # Billing math, Firestore CRUD, demo sandbox, PDF/WhatsApp utils & tests
│   └── types/                # TypeScript domain models (Property, Space, Invoice)
├── firestore.rules           # Strict landlord ownership & schema validation rules
├── firestore.indexes.json    # Composite Firestore indexes
└── firebase.json             # Firebase Hosting (cleanUrls + security headers) & Firestore config
```

---

## Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables & Firebase project:**
   - Copy `.env.example` to `.env.local` and populate your Firebase client keys (`NEXT_PUBLIC_FIREBASE_*` and optional `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY`).
   - Copy `.firebaserc.example` to `.firebaserc` and set your Firebase project ID.
   *(Note: `/dashboard?demo=1` works locally even without live Firebase credentials.)*
3. **Start the development server:**
   ```bash
   npm run dev
   ```

### Verification Commands

```bash
npx tsc --noEmit   # Strict TypeScript check
npm test           # Vitest suite (billing math, export privacy, migration, UI contracts)
npm run lint       # ESLint check
npm run build      # Static production export to out/
```

---

## Firebase & CI/CD Deployment

### GitHub Actions (`ci-deploy.yml`)
Push and pull request events to `main` automatically run `tsc`, `vitest`, `eslint`, and `next build` via [ci-deploy.yml](.github/workflows/ci-deploy.yml). Same-repo pull requests also deploy an expiring **7-day Firebase Hosting preview URL** (test UI changes safely at `/dashboard?demo=1` without touching production data), and merges to `main` deploy live.

To enable automatic PR preview URLs and live Firebase Hosting deployment on `main`, configure these repository secrets under **Settings → Secrets and variables → Actions**:
- `FIREBASE_SERVICE_ACCOUNT_PROPBILL_SAAS_RAMJI`
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` *(optional, if App Check is enabled)*

### Deploying Firestore Rules & Indexes
Whenever [firestore.rules](firestore.rules) or [firestore.indexes.json](firestore.indexes.json) changes, deploy them with Firebase CLI:

```bash
npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes
```

---

## License

Licensed under the [MIT License](LICENSE).
