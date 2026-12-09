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
  });
});
