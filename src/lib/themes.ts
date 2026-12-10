export type ThemeId =
  | "executive-fintech"
  | "apple-glass"
  | "modern-minimal"
  | "supabase"
  | "ocean-breeze"
  | "nature"
  | "sage-garden"
  | "northern-lights"
  | "saas-prop"
  | "sunset-horizon"
  | "pastel-dreams"
  | "amethyst-haze"
  | "caffeine"
  | "darkmatter"
  | "perpetuity"
  | "twitter";

export type ThemeCategory =
  | "signature-fintech"
  | "nature-calm"
  | "warm-expressive"
  | "developer-studio";

export type RotationMode = "manual" | "sequential" | "random";

export type IntervalMinutes = 1 | 15 | 30 | 45 | 60 | 120;

export type ColorScheme = "light" | "dark" | "system";

export type CorbelPalette = "mono" | "pastel" | "ocean" | "sage";

export interface CorbelPaletteMeta {
  id: CorbelPalette;
  label: string;
  tagline: string;
  swatches: [string, string, string, string];
}

export const CORBEL_PALETTES: CorbelPaletteMeta[] = [
  {
    id: "pastel",
    label: "Pastel",
    tagline: "Soft sky, mint, lemon & coral bento tiles over frosted glass",
    swatches: ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"],
  },
  {
    id: "mono",
    label: "Mono",
    tagline: "High-contrast monochrome ink with crisp paper glass",
    swatches: ["#121212", "#ffffff", "#e2e2de", "#a6a6a1"],
  },
  {
    id: "ocean",
    label: "Ocean",
    tagline: "Deep maritime slate with cool coastal teal & sky tiles",
    swatches: ["#173f5f", "#9fcbef", "#9fdce0", "#8fc6d6"],
  },
  {
    id: "sage",
    label: "Sage",
    tagline: "Botanical forest greens paired with warm parchment accents",
    swatches: ["#234a3a", "#bfe0c4", "#ece2a8", "#e9c9a7"],
  },
];

export const ALL_CORBEL_PALETTES: CorbelPalette[] = CORBEL_PALETTES.map(
  (p) => p.id
);

export interface ThemeCategoryMeta {
  id: ThemeCategory;
  label: string;
  description: string;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  category: ThemeCategory;
  source: string;
  swatches: [string, string, string]; // [primary, surface, accent]
  fontLabel: string;
}

export interface ThemePreferences {
  colorScheme: ColorScheme;
  surfacePalette: CorbelPalette;
  defaultThemeId: ThemeId;
  activeThemeId: ThemeId;
  rotationMode: RotationMode;
  intervalMinutes: IntervalMinutes;
  enabledThemeIds: ThemeId[];
  paused: boolean;
  lastSwitchedAt: number;
}

export const THEME_CATEGORIES: ThemeCategoryMeta[] = [
  {
    id: "signature-fintech",
    label: "Signature & Fintech",
    description: "Sharp executive, frosted glass, and modern product palettes",
  },
  {
    id: "nature-calm",
    label: "Nature & Calm",
    description: "Organic greens, cool sky tones, and soothing aurora hues",
  },
  {
    id: "warm-expressive",
    label: "Warm & Expressive",
    description: "Coral sunsets, soft pastels, and violet studio palettes",
  },
  {
    id: "developer-studio",
    label: "Developer & Studio",
    description: "Editorial espresso, monospace precision, and social crispness",
  },
];

export const INTERVAL_OPTIONS: Array<{ value: IntervalMinutes; label: string }> = [
  { value: 1, label: "1 min (Preview)" },
  { value: 15, label: "15 minutes" },
  { value: 30, label: "30 minutes" },
  { value: 45, label: "45 minutes" },
  { value: 60, label: "1 hour" },
  { value: 120, label: "2 hours" },
];

export const THEME_CATALOG: ThemeMeta[] = [
  // Signature & Fintech
  {
    id: "executive-fintech",
    name: "Executive Fintech",
    tagline: "Crisp Indigo & Emerald financial workspace",
    category: "signature-fintech",
    source: "Built-in",
    swatches: ["#4f46e5", "#f8fafc", "#10b981"],
    fontLabel: "Geist Sans",
  },
  {
    id: "apple-glass",
    name: "Apple Liquid Glass",
    tagline: "Frosted translucent glass over soft aurora gradients",
    category: "signature-fintech",
    source: "Apple Glassmorphism",
    swatches: ["#007aff", "#eef4ff", "#34c759"],
    fontLabel: "Geist Sans",
  },
  {
    id: "modern-minimal",
    name: "Modern Minimal",
    tagline: "Clean pure-white canvas with precision electric blue",
    category: "signature-fintech",
    source: "tweakcn",
    swatches: ["#3b82f6", "#ffffff", "#dbeafe"],
    fontLabel: "Inter",
  },
  {
    id: "supabase",
    name: "Supabase",
    tagline: "Crisp neutral surfaces paired with vibrant emerald",
    category: "signature-fintech",
    source: "tweakcn",
    swatches: ["#3ecf8e", "#fcfcfc", "#171717"],
    fontLabel: "Outfit",
  },

  // Nature & Calm
  {
    id: "ocean-breeze",
    name: "Ocean Breeze",
    tagline: "Cool sky sidebar & fresh mint fintech accents",
    category: "nature-calm",
    source: "tweakcn",
    swatches: ["#22c55e", "#f0f8ff", "#34d399"],
    fontLabel: "DM Sans",
  },
  {
    id: "nature",
    name: "Nature",
    tagline: "Organic forest green paired with warm sand canvas",
    category: "nature-calm",
    source: "tweakcn",
    swatches: ["#2d7d46", "#f7f4ee", "#76b085"],
    fontLabel: "Montserrat",
  },
  {
    id: "sage-garden",
    name: "Sage Garden",
    tagline: "Muted botanical sage with subtle paper warmth",
    category: "nature-calm",
    source: "tweakcn",
    swatches: ["#6b8e78", "#f7f6f0", "#bfd1c4"],
    fontLabel: "Antic",
  },
  {
    id: "northern-lights",
    name: "Northern Lights",
    tagline: "Aurora emerald & cyan highlights on crisp cool white",
    category: "nature-calm",
    source: "tweakcn",
    swatches: ["#22a866", "#f9f9fc", "#63d2e8"],
    fontLabel: "Plus Jakarta Sans",
  },

  // Warm & Expressive
  {
    id: "saas-prop",
    name: "SaaS_Prop",
    tagline: "Warm sunset coral & peach modern SaaS palette",
    category: "warm-expressive",
    source: "tweakcn",
    swatches: ["#ff7e5f", "#fff9f5", "#feb47b"],
    fontLabel: "Montserrat",
  },
  {
    id: "sunset-horizon",
    name: "Sunset Horizon",
    tagline: "Radiant tangerine & amber warmth on cream canvas",
    category: "warm-expressive",
    source: "tweakcn",
    swatches: ["#f97316", "#fffaf5", "#fdba74"],
    fontLabel: "Montserrat",
  },
  {
    id: "pastel-dreams",
    name: "Pastel Dreams",
    tagline: "Soft lilac-pink canvas with rounded pill geometry",
    category: "warm-expressive",
    source: "tweakcn",
    swatches: ["#9d6bff", "#f7f2f8", "#f3d9ef"],
    fontLabel: "Open Sans",
  },
  {
    id: "amethyst-haze",
    name: "Amethyst Haze",
    tagline: "Soft lavender surfaces with muted violet & rose",
    category: "warm-expressive",
    source: "tweakcn",
    swatches: ["#8b6da8", "#f7f5fa", "#d99eb4"],
    fontLabel: "Geist Sans",
  },

  // Developer & Studio
  {
    id: "caffeine",
    name: "Caffeine",
    tagline: "Roasted espresso accents on crisp editorial monochrome",
    category: "developer-studio",
    source: "tweakcn",
    swatches: ["#6f4e37", "#fafafa", "#e5e5e5"],
    fontLabel: "System UI",
  },
  {
    id: "darkmatter",
    name: "Darkmatter",
    tagline: "Monospace telemetry with bold amber-orange contrast",
    category: "developer-studio",
    source: "tweakcn",
    swatches: ["#e07a32", "#ffffff", "#1c1f24"],
    fontLabel: "Geist Mono",
  },
  {
    id: "perpetuity",
    name: "Perpetuity",
    tagline: "Sharp teal terminal precision with minimal radius",
    category: "developer-studio",
    source: "tweakcn",
    swatches: ["#26828e", "#ebf3f4", "#d6eaec"],
    fontLabel: "Source Code Pro",
  },
  {
    id: "twitter",
    name: "Twitter",
    tagline: "High-clarity sky blue & pill-rounded social contrast",
    category: "developer-studio",
    source: "tweakcn",
    swatches: ["#1da1f2", "#ffffff", "#e8f5fd"],
    fontLabel: "Open Sans",
  },
];

export const ALL_THEME_IDS: ThemeId[] = THEME_CATALOG.map((t) => t.id);

export function getThemeMeta(id: ThemeId): ThemeMeta {
  return THEME_CATALOG.find((t) => t.id === id) ?? THEME_CATALOG[0];
}

export function getThemesByCategory(
  category: ThemeCategory | "all"
): ThemeMeta[] {
  if (category === "all") return THEME_CATALOG;
  return THEME_CATALOG.filter((t) => t.category === category);
}

export function createDefaultThemePreferences(now: number = Date.now()): ThemePreferences {
  return {
    colorScheme: "light",
    surfacePalette: "pastel",
    defaultThemeId: "executive-fintech",
    activeThemeId: "executive-fintech",
    rotationMode: "manual",
    intervalMinutes: 30,
    enabledThemeIds: [...ALL_THEME_IDS],
    paused: false,
    lastSwitchedAt: now,
  };
}

export function normalizeThemePreferences(
  raw: Partial<ThemePreferences> | null | undefined,
  now: number = Date.now()
): ThemePreferences {
  const base = createDefaultThemePreferences(now);
  if (!raw || typeof raw !== "object") return base;

  const isThemeId = (v: unknown): v is ThemeId =>
    typeof v === "string" && ALL_THEME_IDS.includes(v as ThemeId);

  const rawDefaultThemeId = isThemeId(raw.defaultThemeId)
    ? raw.defaultThemeId
    : base.defaultThemeId;

  const filteredEnabled = Array.isArray(raw.enabledThemeIds)
    ? Array.from(new Set(raw.enabledThemeIds.filter(isThemeId)))
    : [...ALL_THEME_IDS];

  const enabledThemeIds =
    filteredEnabled.length > 0 ? filteredEnabled : [rawDefaultThemeId];

  const defaultThemeId = enabledThemeIds.includes(rawDefaultThemeId)
    ? rawDefaultThemeId
    : enabledThemeIds[0];

  const colorScheme: ColorScheme =
    raw.colorScheme === "light" ||
    raw.colorScheme === "dark" ||
    raw.colorScheme === "system"
      ? raw.colorScheme
      : base.colorScheme;

  const surfacePalette: CorbelPalette =
    typeof raw.surfacePalette === "string" &&
    ALL_CORBEL_PALETTES.includes(raw.surfacePalette as CorbelPalette)
      ? (raw.surfacePalette as CorbelPalette)
      : base.surfacePalette;

  const rotationMode: RotationMode =
    raw.rotationMode === "manual" ||
    raw.rotationMode === "sequential" ||
    raw.rotationMode === "random"
      ? raw.rotationMode
      : base.rotationMode;

  const validIntervals: IntervalMinutes[] = [1, 15, 30, 45, 60, 120];
  const intervalMinutes = validIntervals.includes(
    raw.intervalMinutes as IntervalMinutes
  )
    ? (raw.intervalMinutes as IntervalMinutes)
    : base.intervalMinutes;

  const rawActiveThemeId = isThemeId(raw.activeThemeId)
    ? raw.activeThemeId
    : defaultThemeId;

  const activeThemeId =
    rotationMode === "manual"
      ? defaultThemeId
      : enabledThemeIds.includes(rawActiveThemeId)
        ? rawActiveThemeId
        : defaultThemeId;

  const lastSwitchedAt =
    typeof raw.lastSwitchedAt === "number" && Number.isFinite(raw.lastSwitchedAt)
      ? raw.lastSwitchedAt
      : now;

  return {
    colorScheme,
    surfacePalette,
    defaultThemeId,
    activeThemeId,
    rotationMode,
    intervalMinutes,
    enabledThemeIds,
    paused: Boolean(raw.paused),
    lastSwitchedAt,
  };
}

export function pickNextThemeId(
  currentId: ThemeId,
  mode: RotationMode,
  enabledIds: ThemeId[],
  randomFn: () => number = Math.random
): ThemeId {
  const pool = enabledIds.length > 0 ? enabledIds : ALL_THEME_IDS;
  if (pool.length === 1) return pool[0];

  if (mode === "random") {
    const candidates = pool.filter((id) => id !== currentId);
    const index = Math.floor(
      Math.min(0.999999, Math.max(0, randomFn())) * candidates.length
    );
    return candidates[index] ?? pool[0];
  }

  const currentIdx = pool.indexOf(currentId);
  const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % pool.length;
  return pool[nextIdx];
}

export function shouldRotateTheme(
  prefs: Pick<
    ThemePreferences,
    "rotationMode" | "paused" | "enabledThemeIds" | "lastSwitchedAt" | "intervalMinutes"
  >,
  now: number = Date.now()
): boolean {
  if (prefs.rotationMode === "manual" || prefs.paused) {
    return false;
  }
  if (prefs.enabledThemeIds.length < 2) {
    return false;
  }
  const intervalMs = prefs.intervalMinutes * 60_000;
  return now - prefs.lastSwitchedAt >= intervalMs;
}

export function formatRemainingTime(
  lastSwitchedAt: number,
  intervalMinutes: IntervalMinutes,
  now: number = Date.now()
): string {
  const remainingMs = Math.max(
    0,
    lastSwitchedAt + intervalMinutes * 60_000 - now
  );
  if (remainingMs === 0) return "Due";
  const totalMinutes = Math.ceil(remainingMs / 60_000);
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}
