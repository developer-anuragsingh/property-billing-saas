import { describe, expect, it } from "vitest";
import {
  ALL_THEME_IDS,
  THEME_CATALOG,
  THEME_CATEGORIES,
  createDefaultThemePreferences,
  formatRemainingTime,
  getThemesByCategory,
  normalizeThemePreferences,
  pickNextThemeId,
  shouldRotateTheme,
} from "../themes";

describe("themes engine", () => {
  it("normalizes invalid preferences safely and syncs manual activeThemeId to defaultThemeId", () => {
    const prefs = normalizeThemePreferences(
      {
        defaultThemeId: "apple-glass",
        activeThemeId: "nature",
        rotationMode: "manual",
        intervalMinutes: 45,
      },
      1000
    );

    expect(prefs.defaultThemeId).toBe("apple-glass");
    expect(prefs.activeThemeId).toBe("apple-glass");
    expect(prefs.intervalMinutes).toBe(45);
  });

  it("rotates sequentially across enabled themes and wraps around", () => {
    const pool = ["executive-fintech", "apple-glass", "ocean-breeze"] as const;
    expect(pickNextThemeId("executive-fintech", "sequential", [...pool])).toBe(
      "apple-glass"
    );
    expect(pickNextThemeId("ocean-breeze", "sequential", [...pool])).toBe(
      "executive-fintech"
    );
  });

  it("picks a different theme in random mode when pool has > 1 themes", () => {
    for (let i = 0; i < 10; i += 1) {
      const next = pickNextThemeId(
        "saas-prop",
        "random",
        ALL_THEME_IDS,
        () => i / 10
      );
      expect(next).not.toBe("saas-prop");
    }
  });

  it("evaluates rotation intervals and remaining countdown accurately", () => {
    const base = createDefaultThemePreferences(10_000);
    const autoPrefs = {
      ...base,
      rotationMode: "random" as const,
      intervalMinutes: 30 as const,
      lastSwitchedAt: 10_000,
    };

    expect(shouldRotateTheme(autoPrefs, 10_000 + 29 * 60_000)).toBe(false);
    expect(shouldRotateTheme(autoPrefs, 10_000 + 30 * 60_000)).toBe(true);
    expect(
      shouldRotateTheme({ ...autoPrefs, paused: true }, 10_000 + 60 * 60_000)
    ).toBe(false);

    expect(formatRemainingTime(0, 45, 15 * 60_000)).toBe("30m");
    expect(formatRemainingTime(0, 120, 30 * 60_000)).toBe("1h 30m");
  });

  it("categorizes all 16 themes evenly across 4 categories", () => {
    expect(THEME_CATALOG).toHaveLength(16);
    expect(THEME_CATEGORIES).toHaveLength(4);
    for (const cat of THEME_CATEGORIES) {
      expect(getThemesByCategory(cat.id)).toHaveLength(4);
    }
    expect(getThemesByCategory("all")).toHaveLength(16);
  });

  it("ensures defaultThemeId and activeThemeId stay strictly inside enabledThemeIds", () => {
    const prefs = normalizeThemePreferences(
      {
        defaultThemeId: "caffeine",
        activeThemeId: "twitter",
        rotationMode: "random",
        enabledThemeIds: ["apple-glass", "ocean-breeze"],
      },
      2000
    );

    expect(prefs.enabledThemeIds).toEqual(["apple-glass", "ocean-breeze"]);
    expect(prefs.defaultThemeId).toBe("apple-glass");
    expect(prefs.activeThemeId).toBe("apple-glass");
    expect(prefs.surfacePalette).toBe("pastel");
  });

  it("normalizes surfacePalette safely with pastel fallback", () => {
    const valid = normalizeThemePreferences({ surfacePalette: "ocean" }, 3000);
    expect(valid.surfacePalette).toBe("ocean");

    const invalid = normalizeThemePreferences(
      { surfacePalette: "unknown" as unknown as "pastel" },
      3000
    );
    expect(invalid.surfacePalette).toBe("pastel");
  });
});
