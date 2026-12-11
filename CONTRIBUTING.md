# Contributing to PropBill SaaS

Contributions, bug reports, and UI/UX refinements are welcome!

## Development Workflow

1. Fork or branch from `main` (`git checkout -b feat/your-feature`).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the local dev server:
   ```bash
   npm run dev
   ```
   *(You can test UI changes immediately at `http://localhost:3000/dashboard?demo=1` without configuring live Firebase keys.)*

## Required Pre-PR Checks

Every pull request triggers [ci-deploy.yml](.github/workflows/ci-deploy.yml). Please ensure all checks pass locally before submitting:

```bash
npx tsc --noEmit
npm test
npm run lint
npm run build
```

## Guidelines

- **Firestore Schema & Rules:** Any new field persisted to `properties`, `spaces`, or `invoices` must also update [firestore.rules](firestore.rules) (`hasOnlyAllowedFields` / type checks) and be covered by tests.
- **Privacy Guarantee:** Never pass internal `rentAmount` or rent payment metadata into tenant PDF or WhatsApp reminder generators ([src/lib/export-utils.ts](src/lib/export-utils.ts)).
- **UI Consistency:** Use Corbel surface tokens (`--cb-*`) and shared primitives in [src/components/ui/](src/components/ui/) so features work seamlessly across Light/Dark modes and all 4 palettes.
