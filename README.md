# PropBill SaaS

Multi-property commercial sub-meter electricity billing, shared facility charges, rent tracking, UPI QR invoices, and tenant payment summaries built with Next.js (`output: "export"`), Firebase Auth, Cloud Firestore, and Firebase App Check.

## Local Development

1. Copy `.env.example` to `.env.local` and fill in your Firebase project keys.
2. Copy `.firebaserc.example` to `.firebaserc` and set your Firebase project ID (`propbill-saas-ramji`).
3. Start the dev server:

```bash
npm install
npm run dev
```

## Verification Checks

```bash
npx tsc --noEmit
npm test
npm run lint
npm run build
```

## Firebase Hosting & GitHub Actions CI/CD

Push and pull request events to `main` automatically run `tsc`, `vitest`, `eslint`, and `next build` (static export to `out/`) via [ci-deploy.yml](.github/workflows/ci-deploy.yml).

To enable automatic live deployment to Firebase Hosting on every push to `main`, add these **GitHub Repository Secrets** (`Settings -> Secrets and variables -> Actions`):

- `FIREBASE_SERVICE_ACCOUNT_PROPBILL_SAAS_RAMJI` (generated via `npx firebase-tools@latest init hosting:github` or Google Cloud IAM Service Account JSON with Firebase Hosting Admin access)
- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` (optional, if App Check is configured)
