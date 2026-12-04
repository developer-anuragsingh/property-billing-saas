# Project Context: Commercial Property Billing & Rent SaaS

## 1. Project Overview
We are migrating a single-file HTML/JS/Firebase commercial property billing application (V20) into a scalable, multi-user SaaS platform for landlords. The application automates sub-meter electricity billing, shared fixed charge distribution, flat maintenance fees, internal rent payment tracking, monthly collection matrices, and PDF/CSV exports.

- **Local Workspace:** `./property-billing-saas`
- **Development Strategy:** Local-first development -> Git commits -> GitHub repository -> Cloud deployment.

---

## 2. Tech Stack
- **Framework:** Next.js (App Router) with TypeScript
- **Styling & UI:** Tailwind CSS + `shadcn/ui` + `lucide-react`
- **Backend & Database:** Firebase Authentication & Cloud Firestore
- **Exports:** `jspdf` & `html2canvas` (Single & Bulk PDF invoices), native CSV generator (Accountant Excel export)

---

## 3. Core Business Logic & Billing Formulas

### A. Spaces / Tenants Directory
- Each commercial unit ("Space") belongs to a property and has:
  - `type`: `"Office"` | `"Showroom"`
  - `shop`: Space number (e.g., `"1"`, `"2"`, `"A-101"`)
  - `businessName`: Tenant's business name
  - `name`: Owner/Tenant contact name
  - `monthlyRent`: Editable monthly rent in INR (`₹`) — updated when annual rent increases occur; snapshotted onto invoices at generation time.
  - `startDate` & `endDate`: Lease dates
  - `lastReading`: Latest sub-meter reading (`kWh`)
  - `status`: `"Active"` | `"Vacant"` | `"Deleted"` (Only `"Active"` spaces are included in monthly billing).

### B. Master Utility Bill & Sub-Meter Calculation
When generating bills for a `billingMonth` (`YYYY-MM`):
1. **Inputs:**
   - `masterTotal`: Total utility bill amount (`₹`)
   - `masterFixed`: Fixed demand/connection charges (`₹`)
   - Current sub-meter reading (`currReading`) for each active space.
   - *Edge Case (Faulty/Replaced Meter):* Allow manual override/unlocking of `prevReading` (e.g., resetting to `0` when a new sub-meter replaces a faulty one).
2. **Formulas:**
   - `masterConsumption = masterTotal - masterFixed`
   - `sharedFixedCharge = masterFixed / activeSpacesCount` (Equal split across all active spaces)
   - `maintenanceFee = 500` (Standard flat monthly maintenance & water fee per active space)
   - `unitsConsumed = currReading - prevReading`
   - `totalSubUnits = sum(unitsConsumed of all active spaces)`
   - `perUnitRate = masterConsumption / totalSubUnits` (Effective per-unit rate including duties/adjustments)
   - `unitCost = unitsConsumed * perUnitRate`
   - `totalDue = Math.round(unitCost + sharedFixedCharge + maintenanceFee)`

### C. 3-Toggle Payment Tracking & Strict PDF Rule
- **Internal Tracking (3 Independent Toggles per Monthly Record):**
  1. `rentPaid` (boolean)
  2. `electricityPaid` (boolean)
  3. `maintenancePaid` (boolean)
- **Overall Status Badge:**
  - `Fully Cleared`: `rentPaid && electricityPaid && maintenancePaid`
  - `Unpaid`: `!rentPaid && !electricityPaid && !maintenancePaid`
  - `Partial`: Any combination where 1 or 2 items are paid
- **Crucial PDF Rule:** `rentAmount` is tracked **only** in the app ledger, dashboard metrics, summary matrix, and CSV export. **Generated PDF invoices must NEVER include monthly rent** (since tenants transfer rent directly online); PDFs display only Energy Consumption, Shared Facility Electricity, Maintenance Fee, and `totalDue`.

### D. Ledger, Summary Matrix & Sequential Month Lock
- **Dashboard Summary Cards (Latest Month):**
  - `Expected Revenue`: Sum of (`totalDue + rentAmount`)
  - `Collected`: Sum of paid components (`rentAmount` if `rentPaid`, `unitCost + fixedCost` if `electricityPaid`, `maintenance` if `maintenancePaid`)
  - `Outstanding`: `Expected Revenue - Collected`
- **Collection Summary Matrix:** Displayed at the top of every monthly accordion showing each tenant's status (`✅` / `○`) across **Rent**, **Electric**, **Maint.**, and **Overall Status**.
- **Sequential Lock & Void Month:**
  - Only the **most recent** billing month has an active **Void Month** action.
  - Voiding deletes all invoices for that month and rolls back each tenant's `lastReading` to `prevReading`.
  - All older months remain locked (`🔒 Locked`) to preserve sequential meter reading integrity.

---

## 4. Multi-Tenant SaaS Architecture (Target State)
- **Authentication:** Firebase Auth (Email/Password & Google Sign-In).
- **Data Isolation:** Every Firestore document (`properties`, `spaces`, `invoices`) must include `landlordId` (`user.uid`).
- **Firestore Security Rules:** Enforce `request.auth != null && request.auth.uid == resource.data.landlordId` on all reads/writes.
- **Multi-Property Support:** Allow a single landlord account to manage multiple properties/buildings, each with its own spaces and monthly ledgers.

---

## 5. Folder Structure
```text
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx              # Landing / Auth redirect
│   ├── login/page.tsx        # Landlord login & signup
│   └── dashboard/page.tsx    # Main SaaS workspace (Ledger & Billing)
├── components/
│   ├── ledger/               # Dashboard cards, Monthly accordions, Summary Matrix, 3-toggle cards
│   ├── billing/              # Master bill form & sub-meter inputs (with prevReading override)
│   ├── spaces/               # Space directory table & Add/Edit modal (via header Settings button)
│   └── pdf/                  # Single & Bulk PDF invoice renderer
├── lib/
│   ├── firebase.ts           # Firebase client SDK setup (using .env.local)
│   └── billing-math.ts       # Pure functions for rate, pro-rata fixed split, and status calculation
└── types/
    └── billing.ts            # TypeScript interfaces (Property, Space, Invoice)