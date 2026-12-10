"use client";

import { useState } from "react";
import {
  Check,
  Clock,
  Layers,
  Monitor,
  Moon,
  Palette,
  Pause,
  Play,
  Shuffle,
  Sparkles,
  Sun,
} from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PillSwitch } from "@/components/ui/pill-switch";
import { HoverTip, InfoHint } from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ALL_THEME_IDS,
  CORBEL_PALETTES,
  INTERVAL_OPTIONS,
  THEME_CATALOG,
  THEME_CATEGORIES,
  getThemeMeta,
  getThemesByCategory,
  type ColorScheme,
  type IntervalMinutes,
  type RotationMode,
  type ThemeCategory,
} from "@/lib/themes";

interface ThemeStudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ThemeStudioDialog({
  open,
  onOpenChange,
}: ThemeStudioDialogProps) {
  const {
    preferences,
    surfacePalette,
    countdownLabel,
    setColorScheme,
    setSurfacePalette,
    setDefaultTheme,
    setRotationMode,
    setIntervalMinutes,
    toggleThemeInPool,
    setThemePool,
    setGroupEnabled,
    togglePauseRotation,
    rotateNow,
  } = useTheme();

  const [selectedCategory, setSelectedCategory] = useState<
    ThemeCategory | "all" | "enabled"
  >("all");

  const activeMeta = getThemeMeta(preferences.activeThemeId);
  const defaultMeta = getThemeMeta(preferences.defaultThemeId);

  const visibleCategories =
    selectedCategory === "all" || selectedCategory === "enabled"
      ? THEME_CATEGORIES
      : THEME_CATEGORIES.filter((c) => c.id === selectedCategory);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
        <DialogHeader className="border-b border-[var(--cb-line)] pb-3.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
                <Palette className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="flex items-center gap-1.5">
                  <span>Theme Studio &amp; Auto Switcher</span>
                  <InfoHint text="Choose visual presets, Light/Dark mode, and timed rotation schedules." />
                </DialogTitle>
                <DialogDescription className="mt-0.5">
                  Pick a default preset across {THEME_CATALOG.length} themes in{" "}
                  {THEME_CATEGORIES.length} categories, toggle Light/Dark, or
                  enable timed auto/random switching.
                </DialogDescription>
              </div>
            </div>
            <Badge variant="secondary" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Active: {activeMeta.name}
            </Badge>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1 space-y-5 pt-1">
          {/* Color Scheme (Light / Dark / System) */}
          <div className="rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Appearance Mode</div>
              <p className="text-xs text-muted-foreground">
                Applies independently across every selected or auto-rotated
                theme.
              </p>
            </div>
            <div className="inline-flex rounded-full bg-[var(--cb-well)] p-1 gap-1">
              {(
                [
                  { id: "light", label: "Light", Icon: Sun },
                  { id: "dark", label: "Dark", Icon: Moon },
                  { id: "system", label: "System", Icon: Monitor },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = preferences.colorScheme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={(e) =>
                      setColorScheme(id as ColorScheme, e.currentTarget)
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-xs"
                        : "text-[var(--cb-muted)] hover:text-[var(--cb-text)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Corbel Glass & Bento Surface Palette */}
          <div className="rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold">
                  Glass &amp; Bento Surface Palette
                </div>
                <p className="text-xs text-muted-foreground">
                  Controls the frosted glass backdrop, bento KPI tiles, and
                  interactive chart accents.
                </p>
              </div>
              <Badge variant="outline" className="text-[11px] capitalize">
                {surfacePalette}
              </Badge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CORBEL_PALETTES.map((pal) => {
                const selected = surfacePalette === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => setSurfacePalette(pal.id)}
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                      selected
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "bg-background hover:bg-muted/50"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="grid h-8 w-8 shrink-0 grid-cols-2 overflow-hidden rounded-lg border border-black/10"
                    >
                      {pal.swatches.map((color) => (
                        <span
                          key={color}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold">
                        {pal.label}
                      </span>
                      <span className="block text-[10px] text-muted-foreground truncate">
                        {pal.id === "pastel"
                          ? "Default"
                          : pal.id === "mono"
                            ? "Minimal"
                            : pal.id === "ocean"
                              ? "Coastal"
                              : "Botanical"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Automatic / Random Theme Switching Controls */}
          <div className="rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  Theme Switching Mode
                </div>
                <p className="text-xs text-muted-foreground">
                  Default: <strong>{defaultMeta.name}</strong> • Status:{" "}
                  <strong>{countdownLabel}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {preferences.enabledThemeIds.length < ALL_THEME_IDS.length && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setThemePool(ALL_THEME_IDS)}
                  >
                    <Layers className="mr-1.5 h-3.5 w-3.5" />
                    Enable All ({ALL_THEME_IDS.length})
                  </Button>
                )}
                {preferences.rotationMode !== "manual" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={togglePauseRotation}
                  >
                    {preferences.paused ? (
                      <>
                        <Play className="mr-1.5 h-3.5 w-3.5" />
                        Resume
                      </>
                    ) : (
                      <>
                        <Pause className="mr-1.5 h-3.5 w-3.5" />
                        Pause
                      </>
                    )}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={rotateNow}
                >
                  <Shuffle className="mr-1.5 h-3.5 w-3.5" />
                  Shuffle / Next Now
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    id: "manual",
                    title: "Manual (Fixed Default)",
                    desc: "Always stay on your chosen default theme.",
                  },
                  {
                    id: "sequential",
                    title: "Auto Rotate",
                    desc: "Cycle through enabled themes in order.",
                  },
                  {
                    id: "random",
                    title: "Random Switch",
                    desc: "Pick a surprise theme after each interval.",
                  },
                ] as const
              ).map((opt) => {
                const selected = preferences.rotationMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRotationMode(opt.id as RotationMode)}
                    className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                      selected
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "bg-background hover:bg-muted/50"
                    }`}
                  >
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>{opt.title}</span>
                      {selected && <Check className="h-3.5 w-3.5 text-primary" />}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {preferences.rotationMode !== "manual" && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Label className="text-xs font-medium">
                  Switch Interval ({preferences.enabledThemeIds.length} of{" "}
                  {THEME_CATALOG.length} themes in rotation pool)
                </Label>
                <Select
                  value={String(preferences.intervalMinutes)}
                  onValueChange={(v) => {
                    if (v) setIntervalMinutes(Number(v) as IntervalMinutes);
                  }}
                >
                  <SelectTrigger
                    aria-label="Theme rotation interval"
                    className="w-48 bg-background"
                  >
                    <SelectValue placeholder="Interval">
                      {
                        INTERVAL_OPTIONS.find(
                          (o) => o.value === preferences.intervalMinutes
                        )?.label
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {INTERVAL_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={String(opt.value)}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Category Filter Tabs */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap rounded-full bg-[var(--cb-well)] p-1 gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("all")}
                  className={`px-3 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                    selectedCategory === "all"
                      ? "bg-[var(--cb-glass-3)] dark:bg-white/15 text-[var(--cb-text)] shadow-sm"
                      : "text-[var(--cb-muted)] hover:text-[var(--cb-text)]"
                  }`}
                >
                  All ({THEME_CATALOG.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategory("enabled")}
                  className={`px-3 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                    selectedCategory === "enabled"
                      ? "bg-[var(--cb-glass-3)] dark:bg-white/15 text-[var(--cb-text)] shadow-sm"
                      : "text-[var(--cb-muted)] hover:text-[var(--cb-text)]"
                  }`}
                >
                  Enabled ({preferences.enabledThemeIds.length})
                </button>
                {THEME_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                      selectedCategory === cat.id
                        ? "bg-[var(--cb-glass-3)] dark:bg-white/15 text-[var(--cb-text)] shadow-sm"
                        : "text-[var(--cb-muted)] hover:text-[var(--cb-text)]"
                    }`}
                  >
                    {cat.label} ({getThemesByCategory(cat.id).length})
                  </button>
                ))}
              </div>
              <span className="text-xs text-muted-foreground">
                Toggle switches to enable themes • Click an enabled card to select
              </span>
            </div>

            {/* Grouped Categories */}
            <div className="space-y-5">
              {visibleCategories.map((cat) => {
                const rawCategoryThemes = getThemesByCategory(cat.id);
                const categoryThemes =
                  selectedCategory === "enabled"
                    ? rawCategoryThemes.filter((t) =>
                        preferences.enabledThemeIds.includes(t.id)
                      )
                    : rawCategoryThemes;

                if (categoryThemes.length === 0) return null;

                const catThemeIds = rawCategoryThemes.map((t) => t.id);
                const enabledCountInGroup = catThemeIds.filter((id) =>
                  preferences.enabledThemeIds.includes(id)
                ).length;

                return (
                  <div key={cat.id} className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cb-line)] pb-1.5">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                          {cat.label}
                        </h3>
                        <p className="text-[11px] text-muted-foreground">
                          {cat.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {enabledCountInGroup < catThemeIds.length && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[11px]"
                            onClick={() => setGroupEnabled(catThemeIds, true)}
                          >
                            Enable Group
                          </Button>
                        )}
                        {enabledCountInGroup > 0 &&
                          preferences.enabledThemeIds.length > enabledCountInGroup && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 text-[11px]"
                              onClick={() => setGroupEnabled(catThemeIds, false)}
                            >
                              Disable Group
                            </Button>
                          )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-[11px]"
                          onClick={() => setThemePool(catThemeIds)}
                        >
                          Only This Group
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {categoryThemes.map((theme) => {
                        const isDefault =
                          preferences.defaultThemeId === theme.id;
                        const isActive =
                          preferences.activeThemeId === theme.id;
                        const isEnabled = preferences.enabledThemeIds.includes(
                          theme.id
                        );

                        return (
                          <div
                            key={theme.id}
                            className={`rounded-xl border p-3.5 transition-all flex flex-col justify-between gap-3 ${
                              isActive
                                ? "border-primary bg-primary/5 ring-1 ring-primary"
                                : isEnabled
                                  ? "bg-card hover:bg-muted/30"
                                  : "bg-muted/25 opacity-65"
                            }`}
                          >
                            <HoverTip
                              className="w-full"
                              text={
                                isEnabled
                                  ? `Select ${theme.name} as active workspace theme`
                                  : `Enable ${theme.name} using the toggle below first`
                              }
                            >
                              <button
                                type="button"
                                disabled={!isEnabled}
                                onClick={() => setDefaultTheme(theme.id)}
                                className={`w-full text-left space-y-2 ${
                                  isEnabled
                                    ? "cursor-pointer"
                                    : "cursor-not-allowed"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="text-sm font-bold flex flex-wrap items-center gap-1.5">
                                      <span>{theme.name}</span>
                                      {isDefault && (
                                        <Badge
                                          variant="secondary"
                                          className="text-[10px]"
                                        >
                                          Default
                                        </Badge>
                                      )}
                                      {!isEnabled && (
                                        <Badge
                                          variant="outline"
                                          className="text-[10px]"
                                        >
                                          Disabled
                                        </Badge>
                                      )}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                      {theme.tagline}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                                    {theme.swatches.map((color, idx) => (
                                      <span
                                        key={idx}
                                        className="h-4 w-4 rounded-full border border-black/15 shadow-2xs"
                                        style={{ backgroundColor: color }}
                                      />
                                    ))}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                  <Badge
                                    variant="outline"
                                    className="text-[10px]"
                                  >
                                    {theme.source}
                                  </Badge>
                                  <span>• {theme.fontLabel}</span>
                                </div>
                              </button>
                            </HoverTip>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <span>
                                  {isEnabled ? "In rotation pool" : "Excluded"}
                                </span>
                                <InfoHint text="When enabled, this theme can be selected manually or rotated automatically." />
                              </span>
                              <PillSwitch
                                checked={isEnabled}
                                onCheckedChange={() => toggleThemeInPool(theme.id)}
                                label={isEnabled ? "Enabled" : "Disabled"}
                                ariaLabel={`Toggle ${theme.name} enabled state`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
