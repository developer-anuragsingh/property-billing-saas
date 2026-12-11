# Security Policy

## Security Architecture

PropBill SaaS is designed with defense-in-depth protections for commercial landlord data:

1. **Strict Multi-Tenant Ownership ([firestore.rules](firestore.rules)):**
   Every `properties`, `spaces`, and `invoices` document is scoped to `landlordId == request.auth.uid`, validated against strict `hasOnlyAllowedFields` schemas, numeric upper bounds, and immutable creation keys (`landlordId`, `createdAt`, `propertyId`, `spaceId`, `billingMonth`).
2. **Admin Approval Gate & App Check:**
   New user accounts require admin approval in `access_requests` before Firestore security rules grant write/read access to billing collections. Firebase App Check (reCAPTCHA Enterprise) is supported via `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY`.
3. **Zero-Rent-Leak Shared Payloads:**
   `toTenantPdfInvoiceData()` and `buildTenantUtilityReminder()` strip internal `rentAmount` and landlord payment stamps before generating tenant PDFs, UPI QR URIs, or WhatsApp messages.
4. **Hardened Hosting Headers ([firebase.json](firebase.json)):**
   `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict `Permissions-Policy` are configured for Firebase Hosting.

## Reporting a Vulnerability

If you discover a security issue in `firestore.rules`, client data sanitization, or authentication flows:

- **Do not** open a public GitHub issue with exploit details.
- Report privately via **GitHub Security Advisories** (**Security → Advisories → Report a vulnerability**) on this repository.
- Include steps to reproduce, affected files/rules, and potential impact.
