import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../..");

function readComponent(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

describe("Modal & Dialog 100%-zoom viewport layout contracts", () => {
  it("enforces viewport height bounds and scrollable fallback on base DialogContent", () => {
    const dialogSrc = readComponent("src/components/ui/dialog.tsx");

    expect(dialogSrc).toContain("max-h-[calc(100dvh-2rem)]");
    expect(dialogSrc).toContain("overflow-y-auto");
    expect(dialogSrc).toMatch(/DialogHeader[\s\S]*shrink-0/);
    expect(dialogSrc).toMatch(/DialogFooter[\s\S]*shrink-0/);
  });

  it("ensures every flex-col modal pins header/footer and sets min-h-0 on scrollable bodies", () => {
    const flexModals = [
      "src/components/spaces/space-modal.tsx",
      "src/components/spaces/property-modal.tsx",
      "src/components/spaces/import-v20-dialog.tsx",
      "src/components/spaces/spaces-directory-dialog.tsx",
      "src/components/spaces/manage-properties-dialog.tsx",
      "src/components/billing/generate-bill-dialog.tsx",
      "src/components/auth/admin-approvals-dialog.tsx",
      "src/components/theme/theme-studio-dialog.tsx",
    ];

    for (const relPath of flexModals) {
      const src = readComponent(relPath);
      expect(src, `${relPath} should bound height to 100dvh-2rem`).toContain(
        "max-h-[calc(100dvh-2rem)]"
      );
      expect(src, `${relPath} should use flex-col + overflow-hidden`).toContain(
        "flex flex-col overflow-hidden"
      );
      expect(src, `${relPath} should use min-h-0 on inner flex/scroll area`).toContain(
        "min-h-0"
      );
    }
  });

  it("prevents horizontal column clipping in SpacesDirectoryDialog and placeholder truncation in SpaceModal", () => {
    const directorySrc = readComponent(
      "src/components/spaces/spaces-directory-dialog.tsx"
    );
    expect(directorySrc).toContain("sm:max-w-5xl");
    expect(directorySrc).toContain("whitespace-normal");
    expect(directorySrc).toContain("break-words");

    const spaceModalSrc = readComponent("src/components/spaces/space-modal.tsx");
    expect(spaceModalSrc).toContain("sm:max-w-2xl");

    const themeStudioSrc = readComponent(
      "src/components/theme/theme-studio-dialog.tsx"
    );
    expect(themeStudioSrc).toContain("max-h-[calc(100dvh-2rem)]");
    expect(themeStudioSrc).not.toContain("<h4");
  });

  it("enforces Phase 3 accessibility, autofill, IME safety, and keyboard table scrolling", () => {
    const tableSrc = readComponent("src/components/ui/table.tsx");
    expect(tableSrc).toContain('role="region"');
    expect(tableSrc).toContain("tabIndex={0}");
    expect(tableSrc).toContain('scope = "col"');

    const dialogSrc = readComponent("src/components/ui/dialog.tsx");
    expect(dialogSrc).toContain("initialFocus");
    expect(dialogSrc).toContain("data-info-hint");

    const loginSrc = readComponent("src/app/login/page.tsx");
    expect(loginSrc).toContain('autoComplete="current-password"');
    expect(loginSrc).toContain('autoComplete="new-password"');

    const dedSrc = readComponent("src/components/spaces/space-deductions-section.tsx");
    expect(dedSrc).toContain("isComposing");
    expect(readComponent("src/components/spaces/space-modal.tsx")).toContain(
      "isComposing"
    );

    const dashSrc = readComponent("src/app/dashboard/page.tsx");
    expect(dashSrc).toContain("Skip to main content");
    expect(dashSrc).toContain('id="dashboard-main-content"');
    expect(dashSrc).toContain("propertyDataLoading");
    expect(dashSrc).toContain("Open quick command search");

    const paletteSrc = readComponent("src/components/command/command-palette.tsx");
    expect(paletteSrc).toContain("ArrowDown");
    expect(paletteSrc).toContain("ArrowUp");
    expect(paletteSrc).toContain('role="listbox"');

    const ledgerSrc = readComponent("src/components/ledger/monthly-accordion-ledger.tsx");
    expect(ledgerSrc).toContain("Reset Filters");
    expect(ledgerSrc).toContain("Load earlier months");
    expect(ledgerSrc).toContain("shareSingleInvoicePdf");

    const pdfSrc = readComponent("src/components/pdf/pdf-export.ts");
    expect(pdfSrc).toContain("export async function shareSingleInvoicePdf");
  });
});
