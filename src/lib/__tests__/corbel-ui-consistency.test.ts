import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../..");

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

describe("Corbel UI/UX consistency across portals, ledger, and dialogs", () => {
  it("defines --cb-* tokens on :root so Portals inherit them and bridges semantic tokens", () => {
    const css = readFile("src/app/corbel-surface.css");
    expect(css).toMatch(/:root,\s*\.cb\s*\{/);
    expect(css).toContain(":root[data-corbel-palette=");
    expect(css).toContain("--primary: var(--cb-primary);");
    expect(css).toContain("--popover: var(--cb-float);");
    expect(css).toContain("--tone-collected: var(--cb-up);");
    expect(css).toContain('[data-slot="dialog-content"]');
    expect(css).toContain('[data-slot="select-content"]');
    expect(css).toContain('[data-slot="dropdown-menu-content"]');
  });

  it("applies Corbel surface tokens and pill/rounded geometry across all UI primitives", () => {
    const dialogSrc = readFile("src/components/ui/dialog.tsx");
    expect(dialogSrc).toContain("rounded-[26px]");
    expect(dialogSrc).toContain("var(--cb-float)");

    const cardSrc = readFile("src/components/ui/card.tsx");
    expect(cardSrc).toContain("rounded-[22px]");
    expect(cardSrc).toContain("bg-[var(--cb-glass)]");

    const buttonSrc = readFile("src/components/ui/button.tsx");
    expect(buttonSrc).toContain("rounded-full");
    expect(buttonSrc).toContain("bg-[var(--cb-pill)]");
    expect(buttonSrc).toContain("bg-[var(--cb-down-soft)]");

    const inputSrc = readFile("src/components/ui/input.tsx");
    expect(inputSrc).toContain("rounded-[14px]");
    expect(inputSrc).toContain("bg-[var(--cb-glass-2)]");

    const selectSrc = readFile("src/components/ui/select.tsx");
    expect(selectSrc).toContain("rounded-[20px]");
    expect(selectSrc).toContain("bg-[var(--cb-float)]");

    const dropdownSrc = readFile("src/components/ui/dropdown-menu.tsx");
    expect(dropdownSrc).toContain("rounded-[20px]");
    expect(dropdownSrc).toContain("bg-[var(--cb-float)]");

    const tabsSrc = readFile("src/components/ui/tabs.tsx");
    expect(tabsSrc).toContain("rounded-full");
    expect(tabsSrc).toContain("bg-[var(--cb-well)]");

    const tooltipSrc = readFile("src/components/ui/tooltip.tsx");
    expect(tooltipSrc).toContain("bg-[var(--cb-pill)]");
    expect(tooltipSrc).toContain("text-[var(--cb-on-pill)]");

    const toastSrc = readFile("src/components/ui/toast-provider.tsx");
    expect(toastSrc).toContain("rounded-full");
    expect(toastSrc).toContain("bg-[var(--cb-pill)]");

    const waSrc = readFile("src/components/ui/whatsapp-action-button.tsx");
    expect(waSrc).toContain("rounded-full");
    expect(waSrc).toContain("bg-[var(--cb-up-soft)]");
  });

  it("aligns below-chart ledger, alerts, matrix, summary, and dialogs with Corbel panes & pills", () => {
    const ledgerSrc = readFile(
      "src/components/ledger/monthly-accordion-ledger.tsx"
    );
    expect(ledgerSrc).toContain("cb-pane");
    expect(ledgerSrc).toContain("rounded-[22px]");
    expect(ledgerSrc).toContain("bg-[var(--cb-pill)]");
    expect(ledgerSrc).toContain("bg-[var(--cb-up-soft)]");
    expect(ledgerSrc).toContain("bg-[var(--cb-surface-2)]");
    expect(ledgerSrc).toContain("px-4 sm:px-6 pt-2 pb-6");
    expect(ledgerSrc).toContain("hover:shadow-[var(--cb-shadow-lift)]");

    const dashSrc = readFile("src/app/dashboard/page.tsx");
    expect(dashSrc).toContain("lg:pl-[88px]");
    expect(dashSrc).toContain("PropBill SaaS");
    expect(dashSrc).toContain("CorbelDockNav");

    const primSrc = readFile("src/components/ui/corbel-primitives.tsx");
    expect(primSrc).toContain("export function CorbelDockNav");
    expect(primSrc).toContain("clipPath: clip");

    const alertsSrc = readFile("src/components/ledger/lease-alerts-banner.tsx");
    expect(alertsSrc).toContain("cb-pane rounded-[22px]");
    expect(alertsSrc).toContain("bg-[var(--cb-primary-soft)]");

    const matrixSrc = readFile(
      "src/components/ledger/collection-summary-matrix.tsx"
    );
    expect(matrixSrc).toContain("cb-pane rounded-[22px]");

    const summarySrc = readFile(
      "src/components/ledger/tenant-payment-summary.tsx"
    );
    expect(summarySrc).toContain("bg-[var(--cb-well)]");
    expect(summarySrc).toContain("bg-[var(--cb-pill)]");

    const paletteSrc = readFile("src/components/command/command-palette.tsx");
    expect(paletteSrc).toContain("rounded-[14px]");
    expect(paletteSrc).toContain("bg-[var(--cb-well)]");

    const studioSrc = readFile(
      "src/components/theme/theme-studio-dialog.tsx"
    );
    expect(studioSrc).toContain("rounded-[18px]");
    expect(studioSrc).toContain("bg-[var(--cb-surface-2)]");
  });

  it("uses ReceiptIndianRupee instead of USD Receipt across billing controls", () => {
    for (const file of [
      "src/app/dashboard/page.tsx",
      "src/components/command/command-palette.tsx",
      "src/components/billing/generate-bill-dialog.tsx",
    ]) {
      const src = readFile(file);
      expect(src).toContain("ReceiptIndianRupee");
      expect(src).not.toMatch(/<Receipt[\s/>]/);
    }

    for (const file of [
      "src/app/dashboard/page.tsx",
      "src/components/command/command-palette.tsx",
      "src/components/ledger/lease-alerts-banner.tsx",
    ]) {
      const src = readFile(file);
      expect(src).toContain("DoorOpen");
      expect(src).not.toMatch(/<Settings[\s/>]/);
    }

    const dashDockSrc = readFile("src/app/dashboard/page.tsx");
    expect(dashDockSrc).not.toContain('data-dock-id="new-property"');
    expect(dashDockSrc).toContain('data-dock-id="manage-properties"');
  });

  it("unifies dialog glass chrome, pill close buttons, and eliminates double dividers", () => {
    const dialogSrc = readFile("src/components/ui/dialog.tsx");
    expect(dialogSrc).toContain("backdrop-blur-2xl");
    expect(dialogSrc).toContain("rounded-full bg-[var(--cb-well)]");

    for (const file of [
      "src/components/spaces/manage-properties-dialog.tsx",
      "src/components/spaces/spaces-directory-dialog.tsx",
      "src/components/auth/admin-approvals-dialog.tsx",
      "src/components/spaces/property-modal.tsx",
      "src/components/spaces/space-modal.tsx",
      "src/components/spaces/import-v20-dialog.tsx",
      "src/components/billing/generate-bill-dialog.tsx",
      "src/components/theme/theme-studio-dialog.tsx",
      "src/components/ledger/monthly-accordion-ledger.tsx",
      "src/components/ledger/tenant-payment-summary.tsx",
    ]) {
      const src = readFile(file);
      expect(src).not.toContain("border-b border-border/60");
      expect(src).toContain("rounded-[14px]");
    }

    const alertDialogSrc = readFile("src/components/ui/alert-dialog.tsx");
    expect(alertDialogSrc).toContain("@base-ui/react/alert-dialog");
    expect(alertDialogSrc).toContain("divide-x divide-[var(--cb-line)]");

    const confirmDialogSrc = readFile("src/components/ui/confirm-dialog.tsx");
    expect(confirmDialogSrc).toContain("export function ConfirmDialog");
    expect(confirmDialogSrc).toContain("ShieldQuestionMarkIcon");

    for (const file of [
      "src/app/dashboard/page.tsx",
      "src/components/spaces/manage-properties-dialog.tsx",
      "src/components/spaces/spaces-directory-dialog.tsx",
      "src/components/ledger/monthly-accordion-ledger.tsx",
      "src/components/auth/admin-approvals-dialog.tsx",
    ]) {
      expect(readFile(file)).toContain("<ConfirmDialog");
    }
  });

  it("keeps MotionProvider on domMax strict for layout pills and Corbel primitives", () => {
    const motionSrc = readFile("src/components/motion/motion-provider.tsx");
    expect(motionSrc).toContain("domMax");
    expect(motionSrc).toContain("strict");
  });
});
