"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, m } from "motion/react";
import {
  Building2,
  LayoutDashboard,
  Loader2,
  LogOut,
  Moon,
  Palette,
  Pencil,
  Plus,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Upload,
  Users,
} from "lucide-react";
import { AdminApprovalsDialog } from "@/components/auth/admin-approvals-dialog";
import { ApprovalGateScreen } from "@/components/auth/approval-gate-screen";
import { useAuth } from "@/components/auth/auth-provider";
import { SILK_EASE } from "@/components/motion/motion-provider";
import { PrivacyProvider, usePrivacy } from "@/components/privacy/privacy-provider";
import { GenerateBillDialog } from "@/components/billing/generate-bill-dialog";
import { CommandPalette } from "@/components/command/command-palette";
import { CollectionTrendChart } from "@/components/ledger/collection-trend-chart";
import { DashboardSummaryCards } from "@/components/ledger/dashboard-summary-cards";
import { MonthlyAccordionLedger } from "@/components/ledger/monthly-accordion-ledger";
import { TenantPaymentSummaryView } from "@/components/ledger/tenant-payment-summary";
import { ImportV20Dialog } from "@/components/spaces/import-v20-dialog";
import { ManagePropertiesDialog } from "@/components/spaces/manage-properties-dialog";
import { PropertyModal } from "@/components/spaces/property-modal";
import { SpacesDirectoryDialog } from "@/components/spaces/spaces-directory-dialog";
import { useTheme } from "@/components/theme/theme-provider";
import { ThemeStudioDialog } from "@/components/theme/theme-studio-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/toast-provider";
import { HoverTip, TooltipProvider } from "@/components/ui/tooltip";
import { formatMonthLabel, groupInvoicesByMonth } from "@/lib/billing-math";
import {
  deleteAccessRequest,
  reviewAccessRequest,
  subscribeAllAccessRequests,
} from "@/lib/access-service";
import {
  createProperty,
  createSpace,
  deleteProperty,
  generateMonthlyInvoicesBatch,
  importV20BackupBatch,
  isPropertyActive,
  setPropertyStatus,
  subscribeAllLandlordInvoices,
  subscribeAllLandlordSpaces,
  subscribeInvoices,
  subscribeProperties,
  subscribeSpaces,
  toggleInvoicePayment,
  updateProperty,
  updateSpace,
  voidLatestMonthBatch,
} from "@/lib/firestore-service";
import { getThemeMeta } from "@/lib/themes";
import type { V20BackupFile } from "@/lib/v20-migration";
import type {
  AccessRequest,
  AccessStatus,
  Invoice,
  MonthlyBillingCalculation,
  PaymentMode,
  Property,
  PropertyStatus,
  Space,
  SpaceInput,
} from "@/types/billing";

export default function DashboardPage() {
  return (
    <TooltipProvider>
      <PrivacyProvider defaultHidden={true}>
        <DashboardWorkspace />
      </PrivacyProvider>
    </TooltipProvider>
  );
}

function DashboardWorkspace() {
  const { user, loading: authLoading, configured, access, signOut } = useAuth();
  const { hideAmounts, toggleHideAmounts } = usePrivacy();
  const {
    preferences,
    resolvedColorScheme,
    countdownLabel,
    toggleColorScheme,
    rotateNow,
  } = useTheme();
  const { toast } = useToast();
  const router = useRouter();

  const [properties, setProperties] = useState<Property[]>([]);
  const [propertiesLoaded, setPropertiesLoaded] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("");
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [allLandlordSpaces, setAllLandlordSpaces] = useState<Space[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [allLandlordInvoices, setAllLandlordInvoices] = useState<Invoice[]>([]);
  const [allInvoicesLoading, setAllInvoicesLoading] = useState(false);
  const [activeView, setActiveView] = useState<"ledger" | "summary">("ledger");
  const [summaryScope, setSummaryScope] = useState<"current" | "all">("current");
  const [dbError, setDbError] = useState<string | null>(null);

  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [managePropertiesOpen, setManagePropertiesOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [spacesDialogOpen, setSpacesDialogOpen] = useState(false);
  const [billDialogOpen, setBillDialogOpen] = useState(false);
  const [importV20Open, setImportV20Open] = useState(false);
  const [themeStudioOpen, setThemeStudioOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);

  const isAccessGranted = access.isAdmin || access.status === "approved";

  const storageKey = user ? `propbill_selected_property_${user.uid}` : "";
  const activeThemeMeta = getThemeMeta(preferences.activeThemeId);

  function selectProperty(propertyId: string) {
    setSelectedPropertyId(propertyId);
    if (typeof window !== "undefined" && storageKey && propertyId) {
      window.localStorage.setItem(storageKey, propertyId);
    }
  }

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user || !configured || access.loading || !isAccessGranted) return;

    const unsub = subscribeProperties(
      user.uid,
      (list) => {
        setProperties(list);
        setPropertiesLoaded(true);
        const activeList = list.filter(isPropertyActive);
        const savedId =
          typeof window !== "undefined"
            ? window.localStorage.getItem(`propbill_selected_property_${user.uid}`)
            : null;
        setSelectedPropertyId((prev) => {
          if (prev && activeList.some((p) => p.id === prev)) return prev;
          if (savedId && activeList.some((p) => p.id === savedId)) return savedId;
          return activeList[0]?.id ?? "";
        });
      },
      (err) => {
        setDbError(err.message);
        setPropertiesLoaded(true);
      }
    );

    return () => unsub();
  }, [user, configured, access.loading, isAccessGranted]);

  useEffect(() => {
    if (!user || !configured || !access.isAdmin) {
      return;
    }

    const unsubApprovals = subscribeAllAccessRequests(
      (list) => setAccessRequests(list),
      (err) => setDbError(err.message)
    );

    return () => unsubApprovals();
  }, [user, configured, access.isAdmin]);

  const activeProperties = useMemo(
    () => properties.filter(isPropertyActive),
    [properties]
  );

  const effectiveSelectedPropertyId = useMemo(() => {
    if (
      selectedPropertyId &&
      activeProperties.some((p) => p.id === selectedPropertyId)
    ) {
      return selectedPropertyId;
    }
    return activeProperties[0]?.id ?? "";
  }, [activeProperties, selectedPropertyId]);

  useEffect(() => {
    if (
      !user ||
      !configured ||
      !effectiveSelectedPropertyId ||
      access.loading ||
      !isAccessGranted
    ) {
      return;
    }

    const unsubSpaces = subscribeSpaces(
      user.uid,
      effectiveSelectedPropertyId,
      (list) => setSpaces(list),
      (err) => setDbError(err.message)
    );

    const unsubInvoices = subscribeInvoices(
      user.uid,
      effectiveSelectedPropertyId,
      (list) => setInvoices(list),
      (err) => setDbError(err.message)
    );

    return () => {
      unsubSpaces();
      unsubInvoices();
    };
  }, [
    user,
    configured,
    effectiveSelectedPropertyId,
    access.loading,
    isAccessGranted,
  ]);

  useEffect(() => {
    if (
      !user ||
      !configured ||
      access.loading ||
      !isAccessGranted ||
      activeView !== "summary" ||
      summaryScope !== "all"
    ) {
      return;
    }

    const startTimer = window.setTimeout(() => {
      setAllInvoicesLoading(true);
    }, 0);
    const unsubAll = subscribeAllLandlordInvoices(
      user.uid,
      (list) => {
        setAllLandlordInvoices(list);
        setAllInvoicesLoading(false);
      },
      (err) => {
        setDbError(err.message);
        setAllInvoicesLoading(false);
      }
    );
    const unsubAllSpaces = subscribeAllLandlordSpaces(
      user.uid,
      (list) => setAllLandlordSpaces(list),
      (err) => setDbError(err.message)
    );

    return () => {
      window.clearTimeout(startTimer);
      unsubAll();
      unsubAllSpaces();
    };
  }, [
    user,
    configured,
    access.loading,
    isAccessGranted,
    activeView,
    summaryScope,
  ]);

  const pendingApprovalsCount = useMemo(
    () => accessRequests.filter((r) => r.status === "pending").length,
    [accessRequests]
  );

  const activeProperty = useMemo(
    () =>
      activeProperties.find((p) => p.id === effectiveSelectedPropertyId) ?? null,
    [activeProperties, effectiveSelectedPropertyId]
  );

  const visibleSpaces = useMemo(
    () => (activeProperty ? spaces : []),
    [activeProperty, spaces]
  );
  const visibleInvoices = useMemo(
    () => (activeProperty ? invoices : []),
    [activeProperty, invoices]
  );

  const activeSpaces = useMemo(
    () => visibleSpaces.filter((s) => s.status === "Active"),
    [visibleSpaces]
  );

  const groupedMonths = useMemo(
    () => groupInvoicesByMonth(visibleInvoices),
    [visibleInvoices]
  );

  const existingMonths = useMemo(
    () => groupedMonths.map((g) => g.billingMonth),
    [groupedMonths]
  );

  const latestGroup = groupedMonths[0] ?? null;
  const previousGroup = groupedMonths[1] ?? null;

  async function handleSaveProperty(data: {
    name: string;
    address: string;
    status: PropertyStatus;
    maintenanceFee?: number;
    upiId?: string;
    upiPayeeName?: string;
  }) {
    if (!user) return;
    setDbError(null);
    if (editingProperty) {
      await updateProperty(editingProperty.id, data);
      if (data.status === "Active" && !effectiveSelectedPropertyId) {
        selectProperty(editingProperty.id);
      }
      toast(
        data.status === "Inactive"
          ? `Updated "${data.name}" (Inactive — hidden from dropdown).`
          : `Updated "${data.name}".`
      );
    } else {
      const newId = await createProperty(user.uid, data);
      if (data.status === "Active") {
        selectProperty(newId);
      }
      toast(`Created property "${data.name}".`);
    }
  }

  async function handleTogglePropertyStatus(
    property: Property,
    nextStatus: PropertyStatus
  ) {
    setDbError(null);
    await setPropertyStatus(property.id, nextStatus);
    if (nextStatus === "Active" && !effectiveSelectedPropertyId) {
      selectProperty(property.id);
    }
    toast(
      nextStatus === "Active"
        ? `"${property.name}" activated.`
        : `"${property.name}" deactivated (removed from dropdown).`
    );
  }

  async function handleDeleteProperty(propertyId: string) {
    setDbError(null);
    await deleteProperty(propertyId);
    if (typeof window !== "undefined" && storageKey) {
      window.localStorage.removeItem(storageKey);
    }
    setSelectedPropertyId("");
    toast("Empty property deleted.");
  }

  async function handleCreateSpace(input: SpaceInput) {
    if (!user || !effectiveSelectedPropertyId) return;
    setDbError(null);
    await createSpace(user.uid, effectiveSelectedPropertyId, input);
    toast(`Added Space ${input.shop} (${input.businessName}).`);
  }

  async function handleUpdateSpace(spaceId: string, input: Partial<SpaceInput>) {
    setDbError(null);
    await updateSpace(spaceId, input);
    toast("Space details updated.");
  }

  async function handleGenerateBills(calculation: MonthlyBillingCalculation) {
    if (!user || !effectiveSelectedPropertyId) return;
    setDbError(null);
    await generateMonthlyInvoicesBatch(
      user.uid,
      effectiveSelectedPropertyId,
      calculation
    );
    toast(
      `Generated ${calculation.items.length} invoices for ${formatMonthLabel(calculation.billingMonth)}.`
    );
  }

  async function handleTogglePayment(
    invoiceId: string,
    field: "rentPaid" | "electricityPaid" | "maintenancePaid",
    value: boolean,
    paymentMode: PaymentMode = "UPI"
  ) {
    setDbError(null);
    await toggleInvoicePayment(invoiceId, field, value, paymentMode);
    const label =
      field === "rentPaid"
        ? "Rent"
        : field === "electricityPaid"
          ? "Electricity"
          : "Maintenance";
    toast(`${label} marked as ${value ? `Paid (${paymentMode})` : "Pending"}.`);
  }

  async function handleVoidLatestMonth(
    _billingMonth: string,
    monthInvoices: Invoice[]
  ) {
    setDbError(null);
    const existingSpaceIds = new Set(spaces.map((s) => s.id));
    await voidLatestMonthBatch(monthInvoices, existingSpaceIds);
  }

  async function handleImportV20(
    propertyName: string,
    propertyAddress: string,
    backup: V20BackupFile
  ) {
    if (!user) {
      throw new Error("Please sign in before importing.");
    }
    setDbError(null);
    const result = await importV20BackupBatch(
      user.uid,
      propertyName,
      propertyAddress,
      backup
    );
    selectProperty(result.propertyId);
    toast(
      `Imported ${result.spacesCount} spaces and ${result.invoicesCount} invoices into "${propertyName}".`
    );
    return result;
  }

  if (authLoading || (!user && configured) || (user && access.loading)) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (!user) {
    return null;
  }

  if (configured && !isAccessGranted) {
    return (
      <ApprovalGateScreen
        user={user}
        access={access}
        onSignOut={signOut}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background">
      {/* Executive Fintech Left Sidebar (Desktop) */}
      <aside
        data-slot="app-sidebar"
        className="hidden md:flex md:w-64 lg:w-[264px] md:flex-col md:justify-between border-r border-sidebar-border bg-sidebar text-sidebar-foreground p-4 shrink-0 sticky top-0 h-screen"
      >
        <div className="space-y-5">
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold leading-tight tracking-tight">
                PropBill SaaS
              </h1>
              <p className="text-[11px] text-muted-foreground">Commercial Hub</p>
            </div>
          </div>

          {activeProperties.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-border/75 bg-card/90 p-2.5 shadow-[var(--card-shadow)]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Active Property
                </span>
                {activeProperty && (
                  <HoverTip side="right" text="Edit active property name, address, or status">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProperty(activeProperty);
                        setPropertyModalOpen(true);
                      }}
                      className="text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </HoverTip>
                )}
              </div>
              <Select
                value={effectiveSelectedPropertyId}
                onValueChange={(v) => {
                  if (v) selectProperty(v);
                }}
              >
                <SelectTrigger className="w-full bg-background/80">
                  <SelectValue placeholder="Select property">
                    {activeProperty ? activeProperty.name : "Select property"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeProperties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <div className="flex flex-col text-left">
                        <span className="font-medium">{p.name}</span>
                        {p.address && (
                          <span className="text-[11px] text-muted-foreground">
                            {p.address}
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <nav className="space-y-4 text-xs font-medium">
            {/* Category 1: Billing & Views */}
            <div className="space-y-1">
              <div className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/75">
                Billing &amp; Views
              </div>
              <HoverTip className="w-full" side="right" text="Monthly billing cycles, collection trend chart, and invoice toggles">
                <button
                  type="button"
                  onClick={() => setActiveView("ledger")}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                    activeView === "ledger"
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                    Monthly Ledger
                  </span>
                  <Badge variant="secondary" className="text-[10px] tabular-nums">
                    {groupedMonths.length}
                  </Badge>
                </button>
              </HoverTip>

              {activeProperties.length > 0 && (
                <HoverTip className="w-full" side="right" text="Track tenant rent, electricity, and maintenance payments across timeframes">
                  <button
                    type="button"
                    onClick={() => setActiveView("summary")}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer ${
                      activeView === "summary"
                        ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                        : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Users className="h-4 w-4 shrink-0" />
                      Tenant Summary
                    </span>
                    <Badge variant="outline" className="text-[10px] tabular-nums">
                      {activeSpaces.length}
                    </Badge>
                  </button>
                </HoverTip>
              )}
            </div>

            {/* Category 2: Properties & Units */}
            <div className="space-y-1 pt-2 border-t border-sidebar-border/70">
              <div className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/75">
                Properties &amp; Units
              </div>
              {activeProperty && (
                <HoverTip className="w-full" side="right" text="Manage shops, offices, monthly rents, and starting meter readings">
                  <button
                    type="button"
                    onClick={() => setSpacesDialogOpen(true)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Settings className="h-4 w-4 shrink-0" />
                      Spaces Directory
                    </span>
                    <Badge variant="outline" className="text-[10px] tabular-nums">
                      {activeSpaces.length}
                    </Badge>
                  </button>
                </HoverTip>
              )}

              <HoverTip className="w-full" side="right" text="Create a new commercial complex or building ledger">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProperty(null);
                    setPropertyModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  New Property
                </button>
              </HoverTip>

              {properties.length > 0 && (
                <HoverTip className="w-full" side="right" text="Activate, archive, or edit all properties in one list">
                  <button
                    type="button"
                    onClick={() => setManagePropertiesOpen(true)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <SlidersHorizontal className="h-4 w-4 shrink-0" />
                      Manage Properties
                    </span>
                    <Badge variant="outline" className="text-[10px] tabular-nums">
                      {activeProperties.length}/{properties.length}
                    </Badge>
                  </button>
                </HoverTip>
              )}
            </div>

            {/* Category 3: Workspace & Admin */}
            <div className="space-y-1 pt-2 border-t border-sidebar-border/70">
              <div className="px-2.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/75">
                Workspace &amp; Admin
              </div>
              <HoverTip className="w-full" side="right" text="Import units and past invoices from an older V20 JSON backup">
                <button
                  type="button"
                  onClick={() => setImportV20Open(true)}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
                >
                  <Upload className="h-4 w-4 shrink-0" />
                  Import V20 Data
                </button>
              </HoverTip>

              {access.isAdmin && (
                <HoverTip className="w-full" side="right" text="Approve or decline users waiting for dashboard access">
                  <button
                    type="button"
                    onClick={() => setApprovalsOpen(true)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                      Access Approvals
                    </span>
                    {pendingApprovalsCount > 0 && (
                      <Badge variant="default" className="text-[10px] tabular-nums">
                        {pendingApprovalsCount}
                      </Badge>
                    )}
                  </button>
                </HoverTip>
              )}
            </div>
          </nav>
        </div>

        <div className="space-y-2.5 pt-4 border-t border-sidebar-border">
          {/* Theme Studio Card in Sidebar */}
          <div className="rounded-xl border border-border/75 bg-card/90 p-2.5 space-y-2 shadow-[var(--card-shadow)]">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setThemeStudioOpen(true)}
                className="flex items-center gap-2 text-left min-w-0 cursor-pointer group"
              >
                <Palette className="h-4 w-4 text-primary shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate group-hover:underline">
                    {activeThemeMeta.name}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {preferences.rotationMode === "manual"
                      ? `Manual • ${preferences.enabledThemeIds.length} active`
                      : `${preferences.rotationMode} • ${countdownLabel} (${preferences.enabledThemeIds.length})`}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                <HoverTip text="Switch to next enabled theme">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={rotateNow}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                  </Button>
                </HoverTip>
                <HoverTip
                  text={
                    resolvedColorScheme === "dark"
                      ? "Switch workspace to Light mode"
                      : "Switch workspace to Dark mode"
                  }
                >
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={toggleColorScheme}
                  >
                    {resolvedColorScheme === "dark" ? (
                      <Sun className="h-3.5 w-3.5 text-amber-400" />
                    ) : (
                      <Moon className="h-3.5 w-3.5 text-primary" />
                    )}
                  </Button>
                </HoverTip>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full h-7 text-[11px]"
              onClick={() => setThemeStudioOpen(true)}
            >
              Open Theme Studio
            </Button>
          </div>

          <div className="flex items-center justify-between gap-2 px-1 pt-1">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold truncate">
                  {user.displayName || "Landlord"}
                </span>
                {access.isAdmin && (
                  <Badge variant="outline" className="px-1 py-0 text-[9px]">
                    Admin
                  </Badge>
                )}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                {user.email}
              </div>
            </div>
            <HoverTip text="Sign out of your account">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => signOut()}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </HoverTip>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Universal Frosted Sticky Header */}
        <header
          data-slot="app-header"
          className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur-md"
        >
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center gap-3">
              <div className="flex md:hidden h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold tracking-tight">
                  {activeView === "summary"
                    ? "Tenant Payment Summary"
                    : activeProperty
                      ? activeProperty.name
                      : "PropBill SaaS"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {activeView === "summary"
                    ? "Rent, electricity & maintenance tracking across timeframes"
                    : activeProperty
                      ? `${activeProperty.address || "Commercial Property Ledger"} • ${activeSpaces.length} active space${activeSpaces.length === 1 ? "" : "s"}`
                      : "Multi-property commercial billing workspace"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeProperties.length > 0 && (
                <div className="flex md:hidden items-center gap-1">
                  <Select
                    value={effectiveSelectedPropertyId}
                    onValueChange={(v) => {
                      if (v) selectProperty(v);
                    }}
                  >
                    <SelectTrigger className="min-w-[130px] max-w-[175px] bg-background">
                      <SelectValue placeholder="Property">
                        {activeProperty ? activeProperty.name : "Property"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {activeProperties.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Command Palette Trigger */}
              <HoverTip text="Open quick command search to jump between properties and views (Cmd/Ctrl+K)">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="hidden sm:inline-flex gap-2 text-muted-foreground bg-card/70"
                  onClick={() => setCommandOpen(true)}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="text-xs">Quick jump...</span>
                  <kbd className="rounded border bg-muted px-1.5 py-0.2 text-[10px] font-mono">
                    ⌘K
                  </kbd>
                </Button>
              </HoverTip>

              {/* T4 · Compact ₹ Privacy Switch (Default: OFF / Masked) */}
              <HoverTip
                text={
                  hideAmounts
                    ? "Privacy mode ON: money values are hidden. Click to reveal (Alt+H)."
                    : "Money values are visible. Click to mask for privacy (Alt+H)."
                }
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={!hideAmounts}
                  aria-label={
                    hideAmounts
                      ? "Show financial amounts"
                      : "Hide financial amounts"
                  }
                  onClick={toggleHideAmounts}
                  className="relative after:absolute after:-inset-1.5 inline-flex h-8 items-center rounded-full border border-border/80 bg-card/85 px-1.5 shadow-xs transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-primary/40 cursor-pointer"
                >
                  <span
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      hideAmounts
                        ? "bg-input dark:bg-muted/70 ring-1 ring-inset ring-border"
                        : "bg-primary shadow-inner"
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        hideAmounts
                          ? "translate-x-0.5 bg-card text-muted-foreground ring-1 ring-black/15 dark:ring-white/20"
                          : "translate-x-[18px] bg-primary-foreground text-primary"
                      }`}
                    >
                      ₹
                    </span>
                  </span>
                </button>
              </HoverTip>

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="md:hidden"
                title="Theme Studio"
                onClick={() => setThemeStudioOpen(true)}
              >
                <Palette className="h-4 w-4 text-primary" />
              </Button>

              <Button
                type="button"
                variant="outline"
                size="icon"
                className="md:hidden"
                title={
                  resolvedColorScheme === "dark"
                    ? "Switch to Light Mode"
                    : "Switch to Dark Mode"
                }
                onClick={toggleColorScheme}
              >
                {resolvedColorScheme === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-primary" />
                )}
              </Button>

              {activeProperties.length > 0 && (
                <Button
                  type="button"
                  variant={activeView === "summary" ? "secondary" : "outline"}
                  size="icon"
                  className="md:hidden"
                  title={
                    activeView === "summary"
                      ? "Switch to Monthly Ledger"
                      : "Open Tenant Payment Summary"
                  }
                  onClick={() =>
                    setActiveView((prev) =>
                      prev === "summary" ? "ledger" : "summary"
                    )
                  }
                >
                  {activeView === "summary" ? (
                    <LayoutDashboard className="h-4 w-4" />
                  ) : (
                    <Users className="h-4 w-4" />
                  )}
                </Button>
              )}

              {properties.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="md:hidden"
                  title="Manage Properties"
                  onClick={() => setManagePropertiesOpen(true)}
                >
                  <SlidersHorizontal className="h-4 w-4" />
                </Button>
              )}

              {activeProperty && (
                <>
                  {/* Spaces visible in header on mobile only (desktop uses Sidebar) */}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="md:hidden"
                    onClick={() => setSpacesDialogOpen(true)}
                  >
                    <Settings className="mr-1.5 h-4 w-4" />
                    Spaces
                    <Badge variant="secondary" className="ml-1.5 tabular-nums">
                      {activeSpaces.length}
                    </Badge>
                  </Button>

                  <HoverTip text="Calculate and create monthly rent, electricity, and maintenance invoices">
                    <Button
                      type="button"
                      size="sm"
                      className="cta-sheen"
                      onClick={() => setBillDialogOpen(true)}
                    >
                      <Receipt className="mr-1.5 h-4 w-4" />
                      Generate Monthly Bill
                    </Button>
                  </HoverTip>
                </>
              )}

              {access.isAdmin && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="md:hidden"
                  title="Access Approvals"
                  onClick={() => setApprovalsOpen(true)}
                >
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  {pendingApprovalsCount > 0 && (
                    <Badge variant="default" className="ml-1 tabular-nums">
                      {pendingApprovalsCount}
                    </Badge>
                  )}
                </Button>
              )}

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="md:hidden"
                title="Sign out"
                onClick={() => signOut()}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 space-y-6 px-4 sm:px-6 lg:px-8 py-6">
          {dbError && (
            <Alert variant="destructive">
              <AlertDescription>{dbError}</AlertDescription>
            </Alert>
          )}

          {!propertiesLoaded ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !activeProperty ? (
            properties.length > 0 ? (
              <Card className="mx-auto max-w-lg mt-8">
                <CardHeader>
                  <CardTitle>All Properties Are Currently Inactive</CardTitle>
                  <CardDescription>
                    Your {properties.length} propert{properties.length === 1 ? "y is" : "ies are"} safely preserved with all spaces and invoices intact. Activate a property to resume billing.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={() => setManagePropertiesOpen(true)}
                  >
                    <SlidersHorizontal className="mr-1.5 h-4 w-4" />
                    Manage Properties
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setEditingProperty(null);
                      setPropertyModalOpen(true);
                    }}
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Create New Property
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card className="mx-auto max-w-lg mt-8">
                <CardHeader>
                  <CardTitle>Welcome to PropBill SaaS</CardTitle>
                  <CardDescription>
                    Create your first commercial property or import your V20 backup to manage spaces and monthly utility ledgers.
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={() => {
                      setEditingProperty(null);
                      setPropertyModalOpen(true);
                    }}
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Create First Property
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setImportV20Open(true)}
                  >
                    <Upload className="mr-1.5 h-4 w-4" />
                    Import V20 Data
                  </Button>
                </CardContent>
              </Card>
            )
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              {activeView === "summary" ? (
                <m.div
                  key="view-summary"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: SILK_EASE }}
                >
                  <TenantPaymentSummaryView
                    activeProperty={activeProperty}
                    activeProperties={activeProperties}
                    spaces={visibleSpaces}
                    allLandlordSpaces={allLandlordSpaces}
                    currentPropertyInvoices={visibleInvoices}
                    allLandlordInvoices={allLandlordInvoices}
                    allInvoicesLoading={allInvoicesLoading}
                    propertyScope={summaryScope}
                    onPropertyScopeChange={setSummaryScope}
                    onTogglePayment={handleTogglePayment}
                  />
                </m.div>
              ) : (
                <m.div
                  key="view-ledger"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.24, ease: SILK_EASE }}
                  className="space-y-6"
                >
                  <DashboardSummaryCards
                    latestMonth={latestGroup?.billingMonth ?? null}
                    latestInvoices={latestGroup?.invoices ?? []}
                    previousInvoices={previousGroup?.invoices ?? []}
                    recentHistory={groupedMonths}
                  />

                  <CollectionTrendChart groupedMonths={groupedMonths} />

                  <MonthlyAccordionLedger
                    propertyName={activeProperty.name}
                    upiId={activeProperty.upiId}
                    upiPayeeName={activeProperty.upiPayeeName}
                    spaces={visibleSpaces}
                    groupedMonths={groupedMonths}
                    onTogglePayment={handleTogglePayment}
                    onVoidLatestMonth={handleVoidLatestMonth}
                  />
                </m.div>
              )}
            </AnimatePresence>
          )}
        </main>
      </div>

      {propertyModalOpen && (
        <PropertyModal
          key={editingProperty?.id ?? "new-property"}
          open={propertyModalOpen}
          onOpenChange={setPropertyModalOpen}
          property={editingProperty}
          canDelete={
            Boolean(editingProperty) &&
            editingProperty?.id === effectiveSelectedPropertyId &&
            visibleSpaces.length === 0 &&
            visibleInvoices.length === 0
          }
          onSave={handleSaveProperty}
          onDelete={handleDeleteProperty}
        />
      )}

      <ManagePropertiesDialog
        open={managePropertiesOpen}
        onOpenChange={setManagePropertiesOpen}
        properties={properties}
        selectedPropertyId={effectiveSelectedPropertyId}
        onSelectProperty={selectProperty}
        onToggleStatus={handleTogglePropertyStatus}
        onEditProperty={(p) => {
          setEditingProperty(p);
          setPropertyModalOpen(true);
        }}
        onNewProperty={() => {
          setEditingProperty(null);
          setPropertyModalOpen(true);
        }}
      />

      {activeProperty && (
        <SpacesDirectoryDialog
          open={spacesDialogOpen}
          onOpenChange={setSpacesDialogOpen}
          propertyName={activeProperty.name}
          spaces={visibleSpaces}
          onCreateSpace={handleCreateSpace}
          onUpdateSpace={handleUpdateSpace}
        />
      )}

      {activeProperty && billDialogOpen && (
        <GenerateBillDialog
          key={`${activeProperty.id}-${activeProperty.maintenanceFee ?? ""}-${existingMonths.join(",")}`}
          open={billDialogOpen}
          onOpenChange={setBillDialogOpen}
          propertyName={activeProperty.name}
          defaultMaintenanceFee={activeProperty.maintenanceFee}
          activeSpaces={activeSpaces}
          existingMonths={existingMonths}
          onGenerate={handleGenerateBills}
        />
      )}

      <ImportV20Dialog
        open={importV20Open}
        onOpenChange={setImportV20Open}
        landlordId={user.uid}
        onImport={handleImportV20}
      />

      <ThemeStudioDialog
        open={themeStudioOpen}
        onOpenChange={setThemeStudioOpen}
      />

      {access.isAdmin && (
        <AdminApprovalsDialog
          open={approvalsOpen}
          onOpenChange={setApprovalsOpen}
          requests={accessRequests}
          adminUid={user.uid}
          onReview={async (targetUid: string, status: AccessStatus) => {
            await reviewAccessRequest(targetUid, status, user.uid);
            toast(
              status === "approved"
                ? "User approved for dashboard access."
                : "User access declined/revoked."
            );
          }}
          onDelete={async (targetUid: string) => {
            await deleteAccessRequest(targetUid);
            toast("Access request record removed.");
          }}
        />
      )}

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        properties={activeProperties}
        selectedPropertyId={effectiveSelectedPropertyId}
        hasActiveProperty={Boolean(activeProperty)}
        onSelectProperty={selectProperty}
        onOpenSpaces={() => setSpacesDialogOpen(true)}
        onOpenGenerateBill={() => setBillDialogOpen(true)}
        onOpenLedgerView={() => setActiveView("ledger")}
        onOpenSummaryView={() => setActiveView("summary")}
        onOpenNewProperty={() => {
          setEditingProperty(null);
          setPropertyModalOpen(true);
        }}
        onOpenManageProperties={() => setManagePropertiesOpen(true)}
        onOpenImportV20={() => setImportV20Open(true)}
        onOpenThemeStudio={() => setThemeStudioOpen(true)}
      />
    </div>
  );
}
