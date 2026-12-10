"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import {
  Building2,
  DoorOpen,
  Moon,
  Palette,
  Plus,
  ReceiptIndianRupee,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Upload,
  Users,
} from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { THEME_CATALOG } from "@/lib/themes";
import type { Property } from "@/types/billing";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  properties: Property[];
  selectedPropertyId: string;
  hasActiveProperty: boolean;
  onSelectProperty: (id: string) => void;
  onOpenSpaces: () => void;
  onOpenGenerateBill: () => void;
  onOpenLedgerView: () => void;
  onOpenSummaryView: () => void;
  onOpenNewProperty: () => void;
  onOpenManageProperties: () => void;
  onOpenImportV20: () => void;
  onOpenThemeStudio: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPalette({
  open,
  onOpenChange,
  properties,
  selectedPropertyId,
  hasActiveProperty,
  onSelectProperty,
  onOpenSpaces,
  onOpenGenerateBill,
  onOpenLedgerView,
  onOpenSummaryView,
  onOpenNewProperty,
  onOpenManageProperties,
  onOpenImportV20,
  onOpenThemeStudio,
}: CommandPaletteProps) {
  const {
    preferences,
    resolvedColorScheme,
    toggleColorScheme,
    setDefaultTheme,
    rotateNow,
  } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const items = useMemo<PaletteItem[]>(() => {
    const closeAnd = (fn: () => void) => () => {
      onOpenChange(false);
      fn();
    };

    const list: PaletteItem[] = [];

    if (hasActiveProperty) {
      list.push(
        {
          id: "gen-bill",
          group: "Actions",
          label: "Generate Monthly Bill",
          hint: "Master utility + sub-meters",
          icon: <ReceiptIndianRupee className="h-4 w-4 text-primary" />,
          run: closeAnd(onOpenGenerateBill),
        },
        {
          id: "spaces-dir",
          group: "Actions",
          label: "Open Spaces Directory",
          hint: "Manage units, rent & meter readings",
          icon: <DoorOpen className="h-4 w-4 text-muted-foreground" />,
          run: closeAnd(onOpenSpaces),
        }
      );
    }

    list.push(
      {
        id: "view-ledger",
        group: "Actions",
        label: "Open Monthly Ledger",
        hint: "Monthly bills & trend charts",
        icon: <Building2 className="h-4 w-4 text-muted-foreground" />,
        run: closeAnd(onOpenLedgerView),
      },
      {
        id: "view-summary",
        group: "Actions",
        label: "Open Tenant Payment Summary",
        hint: "Rent, electricity & maintenance history",
        icon: <Users className="h-4 w-4 text-primary" />,
        run: closeAnd(onOpenSummaryView),
      },
      {
        id: "new-prop",
        group: "Actions",
        label: "Create New Property",
        icon: <Plus className="h-4 w-4 text-muted-foreground" />,
        run: closeAnd(onOpenNewProperty),
      },
      {
        id: "manage-props",
        group: "Actions",
        label: "Manage Properties (Active / Inactive)",
        hint: "Control dropdown visibility",
        icon: <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />,
        run: closeAnd(onOpenManageProperties),
      },
      {
        id: "import-v20",
        group: "Actions",
        label: "Import V20 Backup JSON",
        icon: <Upload className="h-4 w-4 text-muted-foreground" />,
        run: closeAnd(onOpenImportV20),
      },
      {
        id: "theme-studio",
        group: "Appearance",
        label: "Open Theme Studio",
        hint: "Auto-rotate & interval settings",
        icon: <Palette className="h-4 w-4 text-primary" />,
        run: closeAnd(onOpenThemeStudio),
      },
      {
        id: "toggle-scheme",
        group: "Appearance",
        label:
          resolvedColorScheme === "dark"
            ? "Switch to Light Mode"
            : "Switch to Dark Mode",
        icon:
          resolvedColorScheme === "dark" ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-primary" />
          ),
        run: closeAnd(toggleColorScheme),
      },
      {
        id: "shuffle-theme",
        group: "Appearance",
        label: "Shuffle / Next Theme Now",
        icon: <Shuffle className="h-4 w-4 text-muted-foreground" />,
        run: closeAnd(rotateNow),
      }
    );

    for (const p of properties) {
      list.push({
        id: `prop-${p.id}`,
        group: "Properties",
        label: p.name,
        hint: p.id === selectedPropertyId ? "Active" : p.address || "Switch property",
        icon: <Building2 className="h-4 w-4 text-muted-foreground" />,
        run: closeAnd(() => onSelectProperty(p.id)),
      });
    }

    const enabledThemes = THEME_CATALOG.filter((t) =>
      preferences.enabledThemeIds.includes(t.id)
    );

    for (const theme of enabledThemes) {
      list.push({
        id: `theme-${theme.id}`,
        group: "Switch Default Theme",
        label: theme.name,
        hint:
          preferences.activeThemeId === theme.id
            ? "Current"
            : theme.source,
        icon: (
          <span
            className="h-3.5 w-3.5 rounded-full border border-black/15"
            style={{ backgroundColor: theme.swatches[0] }}
          />
        ),
        run: closeAnd(() => setDefaultTheme(theme.id)),
      });
    }

    return list;
  }, [
    hasActiveProperty,
    onOpenChange,
    onOpenGenerateBill,
    onOpenImportV20,
    onOpenLedgerView,
    onOpenManageProperties,
    onOpenNewProperty,
    onOpenSpaces,
    onOpenSummaryView,
    onOpenThemeStudio,
    onSelectProperty,
    preferences,
    properties,
    resolvedColorScheme,
    rotateNow,
    selectedPropertyId,
    setDefaultTheme,
    toggleColorScheme,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint ?? "").toLowerCase().includes(q)
    );
  }, [items, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, PaletteItem[]>();
    for (const item of filtered) {
      const arr = map.get(item.group) ?? [];
      arr.push(item);
      map.set(item.group, arr);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const orderedItems = useMemo(
    () => grouped.flatMap(([, groupItems]) => groupItems),
    [grouped]
  );

  const clampedIndex =
    orderedItems.length > 0 ? Math.min(activeIndex, orderedItems.length - 1) : 0;

  useEffect(() => {
    if (!open || orderedItems.length === 0) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-cmd-index="${clampedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [clampedIndex, open, orderedItems.length]);

  function handleInputKeyDown(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (orderedItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % orderedItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + orderedItems.length) % orderedItems.length
      );
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(orderedItems.length - 1);
    } else if (e.key === "Enter") {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      const target = orderedItems[clampedIndex];
      if (target) {
        e.preventDefault();
        target.run();
      }
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setQuery("");
          setActiveIndex(0);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-lg p-0 overflow-hidden gap-0"
      >
        <DialogTitle className="sr-only">Quick Command Palette</DialogTitle>
        <div className="flex items-center border-b px-3.5 py-2.5 gap-2">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            aria-label="Search commands, properties, and themes"
            placeholder="Jump to property, theme, or action..."
            className="border-0 shadow-none focus-visible:ring-0 px-0 h-8 text-sm bg-transparent"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="inline-flex items-center rounded-full border border-[var(--cb-line)] bg-[var(--cb-well)] px-2 py-0.5 text-[10px] font-mono text-[var(--cb-muted)] hover:text-[var(--cb-text)] cursor-pointer shrink-0"
          >
            ESC
          </button>
        </div>

        <div
          ref={listRef}
          role="listbox"
          aria-label="Command results"
          className="max-h-80 overflow-y-auto p-2 space-y-3"
        >
          {grouped.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No matching commands found.
            </div>
          ) : (
            (() => {
              let runningIndex = 0;
              return grouped.map(([groupName, groupItems]) => (
                <div key={groupName} className="space-y-1">
                  <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {groupName}
                  </div>
                  {groupItems.map((item) => {
                    const idx = runningIndex;
                    runningIndex += 1;
                    const isHighlighted = idx === clampedIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={isHighlighted}
                        data-cmd-index={idx}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={item.run}
                        className={`w-full flex items-center justify-between gap-3 rounded-[14px] px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                          isHighlighted
                            ? "bg-[var(--cb-well)] text-[var(--cb-text)] ring-1 ring-[var(--cb-primary)]/35"
                            : "hover:bg-[var(--cb-well)]/70"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5 font-medium">
                          {item.icon}
                          <span>{item.label}</span>
                        </span>
                        {item.hint && (
                          <span className="text-[11px] text-muted-foreground">
                            {item.hint}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ));
            })()
          )}
        </div>
        <div className="flex items-center justify-between border-t border-[var(--cb-line)] bg-[var(--cb-surface-2)] px-3.5 py-2 text-[11px] text-[var(--cb-muted)]">
          <span>↑↓ Navigate &bull; ↵ Run</span>
          <span>{orderedItems.length} result{orderedItems.length === 1 ? "" : "s"}</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
