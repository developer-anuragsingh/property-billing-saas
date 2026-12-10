"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useToast } from "@/components/ui/toast-provider";
import {
  createDefaultThemePreferences,
  formatRemainingTime,
  getThemeMeta,
  normalizeThemePreferences,
  pickNextThemeId,
  shouldRotateTheme,
  type ColorScheme,
  type CorbelPalette,
  type IntervalMinutes,
  type RotationMode,
  type ThemeId,
  type ThemePreferences,
} from "@/lib/themes";

export type ThemeTransitionTarget =
  | HTMLElement
  | { currentTarget?: EventTarget | null }
  | null
  | undefined;

interface ThemeContextValue {
  preferences: ThemePreferences;
  resolvedColorScheme: "light" | "dark";
  surfacePalette: CorbelPalette;
  countdownLabel: string;
  setColorScheme: (
    scheme: ColorScheme,
    anchorOrEvent?: ThemeTransitionTarget
  ) => void;
  toggleColorScheme: (anchorOrEvent?: ThemeTransitionTarget) => void;
  setSurfacePalette: (palette: CorbelPalette) => void;
  setDefaultTheme: (themeId: ThemeId) => void;
  setRotationMode: (mode: RotationMode) => void;
  setIntervalMinutes: (minutes: IntervalMinutes) => void;
  toggleThemeInPool: (themeId: ThemeId) => void;
  setThemePool: (themeIds: ThemeId[]) => void;
  setGroupEnabled: (themeIds: ThemeId[], enabled: boolean) => void;
  togglePauseRotation: () => void;
  rotateNow: () => void;
}

const PREFS_STORAGE_KEY = "propbill_theme_prefs_v1";

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getSystemColorScheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyThemeToDocument(
  themeId: ThemeId,
  surfacePalette: CorbelPalette,
  resolvedScheme: "light" | "dark",
  preferenceScheme: ColorScheme
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", themeId);
  root.setAttribute("data-corbel-palette", surfacePalette);
  root.classList.toggle("dark", resolvedScheme === "dark");

  const metaContent =
    preferenceScheme === "system" ? "light dark" : preferenceScheme;
  let meta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "color-scheme";
    document.head.appendChild(meta);
  }
  meta.content = metaContent;
}

function resolveAnchorElement(target?: ThemeTransitionTarget): HTMLElement | null {
  if (!target || typeof HTMLElement === "undefined") return null;
  if (target instanceof HTMLElement) return target;
  if (
    typeof target === "object" &&
    "currentTarget" in target &&
    target.currentTarget instanceof HTMLElement
  ) {
    return target.currentTarget;
  }
  return null;
}

function runCircularThemeTransition(
  applyUpdate: () => void,
  anchorOrEvent?: ThemeTransitionTarget
) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    applyUpdate();
    return;
  }
  const anchorEl = resolveAnchorElement(anchorOrEvent);
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };
  if (!doc.startViewTransition || reduceMotion || !anchorEl) {
    applyUpdate();
    return;
  }

  const rect = anchorEl.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  doc
    .startViewTransition(applyUpdate)
    .ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 580,
          easing: "cubic-bezier(0.65, 0, 0.35, 1)",
          pseudoElement: "::view-transition-new(root)",
        }
      );
    })
    .catch(() => {
      // Progressive enhancement only
    });
}

function readStoredPreferences(): ThemePreferences {
  if (typeof window === "undefined") {
    return createDefaultThemePreferences(0);
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) {
      return normalizeThemePreferences(JSON.parse(raw), Date.now());
    }
    const legacyScheme = window.localStorage.getItem("propbill_theme");
    return normalizeThemePreferences(
      legacyScheme === "dark" || legacyScheme === "light" || legacyScheme === "system"
        ? { colorScheme: legacyScheme }
        : null,
      Date.now()
    );
  } catch {
    return createDefaultThemePreferences(Date.now());
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();

  const [preferences, setPreferences] = useState<ThemePreferences>(() =>
    readStoredPreferences()
  );
  const [systemScheme, setSystemScheme] = useState<"light" | "dark">(() =>
    getSystemColorScheme()
  );
  const [nowTick, setNowTick] = useState<number>(0);
  const prefsRef = useRef<ThemePreferences>(preferences);

  const resolvedColorScheme: "light" | "dark" =
    preferences.colorScheme === "system"
      ? systemScheme
      : preferences.colorScheme;

  const persistPreferences = useCallback((next: ThemePreferences) => {
    prefsRef.current = next;
    setPreferences(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    }
  }, []);

  useEffect(() => {
    prefsRef.current = preferences;
  }, [preferences]);

  useEffect(() => {
    applyThemeToDocument(
      preferences.activeThemeId,
      preferences.surfacePalette,
      resolvedColorScheme,
      preferences.colorScheme
    );
  }, [
    preferences.activeThemeId,
    preferences.surfacePalette,
    preferences.colorScheme,
    resolvedColorScheme,
  ]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => setSystemScheme(media.matches ? "dark" : "light");
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, []);

  useEffect(() => {
    const tick = () => {
      const currentNow = Date.now();
      setNowTick(currentNow);
      const prev = prefsRef.current;
      if (!shouldRotateTheme(prev, currentNow)) {
        return;
      }
      const nextThemeId = pickNextThemeId(
        prev.activeThemeId,
        prev.rotationMode,
        prev.enabledThemeIds
      );
      const updated: ThemePreferences = {
        ...prev,
        activeThemeId: nextThemeId,
        lastSwitchedAt: currentNow,
      };
      persistPreferences(updated);
      const meta = getThemeMeta(nextThemeId);
      toast(`Auto-switched theme to ${meta.name}`, "info");
    };

    const initialTimer = window.setTimeout(tick, 0);
    const interval = window.setInterval(tick, 15_000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [persistPreferences, toast]);

  function setColorScheme(
    colorScheme: ColorScheme,
    anchorOrEvent?: ThemeTransitionTarget
  ) {
    const nextResolved: "light" | "dark" =
      colorScheme === "system" ? systemScheme : colorScheme;
    const commit = () => {
      applyThemeToDocument(
        prefsRef.current.activeThemeId,
        prefsRef.current.surfacePalette,
        nextResolved,
        colorScheme
      );
      persistPreferences({ ...prefsRef.current, colorScheme });
    };
    runCircularThemeTransition(commit, anchorOrEvent);
  }

  function toggleColorScheme(anchorOrEvent?: ThemeTransitionTarget) {
    setColorScheme(
      resolvedColorScheme === "dark" ? "light" : "dark",
      anchorOrEvent
    );
  }

  function setSurfacePalette(surfacePalette: CorbelPalette) {
    persistPreferences({ ...prefsRef.current, surfacePalette });
  }

  function setDefaultTheme(themeId: ThemeId) {
    if (!preferences.enabledThemeIds.includes(themeId)) {
      toast("Enable this theme first to select it.", "info");
      return;
    }
    const now = Date.now();
    persistPreferences({
      ...preferences,
      defaultThemeId: themeId,
      activeThemeId: themeId,
      lastSwitchedAt: now,
    });
    setNowTick(now);
  }

  function setRotationMode(rotationMode: RotationMode) {
    const now = Date.now();
    persistPreferences({
      ...preferences,
      rotationMode,
      activeThemeId:
        rotationMode === "manual"
          ? preferences.defaultThemeId
          : preferences.activeThemeId,
      paused: false,
      lastSwitchedAt: now,
    });
    setNowTick(now);
  }

  function setIntervalMinutes(intervalMinutes: IntervalMinutes) {
    const now = Date.now();
    persistPreferences({
      ...preferences,
      intervalMinutes,
      lastSwitchedAt: now,
    });
    setNowTick(now);
  }

  function toggleThemeInPool(themeId: ThemeId) {
    const exists = preferences.enabledThemeIds.includes(themeId);
    if (exists && preferences.enabledThemeIds.length <= 1) {
      toast("Keep at least 1 theme enabled.", "info");
      return;
    }
    const nextPool = exists
      ? preferences.enabledThemeIds.filter((id) => id !== themeId)
      : [...preferences.enabledThemeIds, themeId];

    const fallbackId = nextPool[0];
    const nextDefault = nextPool.includes(preferences.defaultThemeId)
      ? preferences.defaultThemeId
      : fallbackId;
    const nextActive = nextPool.includes(preferences.activeThemeId)
      ? preferences.activeThemeId
      : nextDefault;

    persistPreferences({
      ...preferences,
      enabledThemeIds: nextPool,
      defaultThemeId: nextDefault,
      activeThemeId: nextActive,
    });

    if (exists && preferences.activeThemeId === themeId) {
      toast(
        `Disabled ${getThemeMeta(themeId).name} • Switched to ${getThemeMeta(nextActive).name}`,
        "info"
      );
    }
  }

  function setThemePool(themeIds: ThemeId[]) {
    const unique = Array.from(new Set(themeIds));
    if (unique.length === 0) return;
    const now = Date.now();
    const nextDefault = unique.includes(preferences.defaultThemeId)
      ? preferences.defaultThemeId
      : unique[0];
    const nextActive = unique.includes(preferences.activeThemeId)
      ? preferences.activeThemeId
      : nextDefault;
    persistPreferences({
      ...preferences,
      enabledThemeIds: unique,
      defaultThemeId: nextDefault,
      activeThemeId: nextActive,
      lastSwitchedAt: now,
    });
    setNowTick(now);
    toast(`Active themes updated (${unique.length} enabled).`, "info");
  }

  function setGroupEnabled(themeIds: ThemeId[], enabled: boolean) {
    if (enabled) {
      const nextPool = Array.from(
        new Set([...preferences.enabledThemeIds, ...themeIds])
      );
      persistPreferences({
        ...preferences,
        enabledThemeIds: nextPool,
      });
      toast(`Enabled group (${nextPool.length} active themes).`, "info");
      return;
    }

    const idSet = new Set(themeIds);
    const remaining = preferences.enabledThemeIds.filter((id) => !idSet.has(id));
    if (remaining.length === 0) {
      toast("Keep at least 1 theme enabled.", "info");
      return;
    }
    setThemePool(remaining);
  }

  function togglePauseRotation() {
    const now = Date.now();
    persistPreferences({
      ...preferences,
      paused: !preferences.paused,
      lastSwitchedAt: now,
    });
    setNowTick(now);
  }

  function rotateNow() {
    const now = Date.now();
    const effectiveMode =
      preferences.rotationMode === "manual"
        ? "random"
        : preferences.rotationMode;
    const nextId = pickNextThemeId(
      preferences.activeThemeId,
      effectiveMode,
      preferences.enabledThemeIds
    );
    persistPreferences({
      ...preferences,
      activeThemeId: nextId,
      lastSwitchedAt: now,
    });
    setNowTick(now);
    toast(`Switched theme to ${getThemeMeta(nextId).name}`, "info");
  }

  const countdownLabel =
    preferences.rotationMode === "manual"
      ? "Manual"
      : preferences.paused
        ? "Paused"
        : nowTick === 0
          ? `${preferences.intervalMinutes}m`
          : formatRemainingTime(
              preferences.lastSwitchedAt,
              preferences.intervalMinutes,
              nowTick
            );

  return (
    <ThemeContext.Provider
      value={{
        preferences,
        resolvedColorScheme,
        surfacePalette: preferences.surfacePalette,
        countdownLabel,
        setColorScheme,
        toggleColorScheme,
        setSurfacePalette,
        setDefaultTheme,
        setRotationMode,
        setIntervalMinutes,
        toggleThemeInPool,
        setThemePool,
        setGroupEnabled,
        togglePauseRotation,
        rotateNow,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return ctx;
}
