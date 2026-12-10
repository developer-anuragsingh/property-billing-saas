"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  Building2,
  CheckCircle2,
  Layers,
  Loader2,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { HoverTip, InfoHint } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PillSwitch } from "@/components/ui/pill-switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { STANDARD_MAINTENANCE_FEE, formatINR } from "@/lib/billing-math";
import { isPropertyActive } from "@/lib/firestore-service";
import type { Property, PropertyStatus } from "@/types/billing";

interface ManagePropertiesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  properties: Property[];
  selectedPropertyId: string;
  onSelectProperty: (propertyId: string) => void;
  onToggleStatus: (property: Property, nextStatus: PropertyStatus) => Promise<void>;
  onEditProperty: (property: Property) => void;
  onNewProperty: () => void;
  canDeleteProperty?: (property: Property) => boolean;
  onDeleteProperty?: (propertyId: string) => Promise<void>;
}

export function ManagePropertiesDialog({
  open,
  onOpenChange,
  properties,
  selectedPropertyId,
  onSelectProperty,
  onToggleStatus,
  onEditProperty,
  onNewProperty,
  canDeleteProperty,
  onDeleteProperty,
}: ManagePropertiesDialogProps) {
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pendingToggle, setPendingToggle] = useState<{
    property: Property;
    nextStatus: PropertyStatus;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Property | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const p of properties) {
      if (isPropertyActive(p)) active += 1;
      else inactive += 1;
    }
    return { total: properties.length, active, inactive };
  }, [properties]);

  const visibleProperties = useMemo(() => {
    if (filter === "active") return properties.filter(isPropertyActive);
    if (filter === "inactive") return properties.filter((p) => !isPropertyActive(p));
    return properties;
  }, [properties, filter]);

  async function confirmToggleStatus() {
    if (!pendingToggle) return;
    setError(null);
    setBusyId(pendingToggle.property.id);
    try {
      await onToggleStatus(pendingToggle.property, pendingToggle.nextStatus);
      setPendingToggle(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update property status."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || !onDeleteProperty) return;
    setError(null);
    setDeleting(true);
    try {
      await onDeleteProperty(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete property."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
        <DialogHeader className="border-b border-[var(--cb-line)] pb-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 pr-10">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
                <SlidersHorizontal className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="flex items-center gap-1.5">
                  <span>Manage Properties</span>
                  <InfoHint text="Switch properties between Active and Inactive, or edit their name and address." />
                </DialogTitle>
                <DialogDescription className="mt-0.5">
                  Activate or archive properties without deleting any spaces or historical billing data.
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <HoverTip text="Create another commercial building or complex">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onNewProperty();
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Property
                </Button>
              </HoverTip>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={filter}
            onValueChange={(v) => setFilter(v as "all" | "active" | "inactive")}
          >
            <TabsList>
              <TabsTrigger value="all" className="gap-1.5">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                All ({counts.total})
              </TabsTrigger>
              <TabsTrigger value="active" className="gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Active ({counts.active})
              </TabsTrigger>
              <TabsTrigger value="inactive" className="gap-1.5">
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                Inactive ({counts.inactive})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <span className="text-xs text-muted-foreground">
            {counts.active} shown in dropdown
          </span>
        </div>

        {error && (
          <div className="rounded-[16px] border border-[color-mix(in_srgb,var(--cb-down)_30%,transparent)] bg-[var(--cb-down-soft)]/55 px-3.5 py-2.5 text-xs text-[var(--cb-down)]">
            {error}
          </div>
        )}

        {visibleProperties.length === 0 ? (
          <div className="rounded-[18px] border border-dashed border-[var(--cb-line-2)] bg-[var(--cb-surface-2)] p-8 text-center space-y-3">
            <p className="text-sm text-muted-foreground">
              {filter === "all"
                ? "No properties created yet."
                : `No ${filter} properties found.`}
            </p>
            {filter === "all" && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onNewProperty();
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Property
              </Button>
            )}
          </div>
        ) : (
          <div className="rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] overflow-auto min-h-0 flex-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Property</TableHead>
                  <TableHead>
                    <span className="inline-flex items-center gap-1">
                      <span>Visibility Status</span>
                      <InfoHint text="Active properties appear in the top switcher. Inactive ones stay safely archived." />
                    </span>
                  </TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleProperties.map((property) => {
                  const active = isPropertyActive(property);
                  const isCurrent = active && property.id === selectedPropertyId;
                  const isBusy = busyId === property.id;

                  return (
                    <TableRow
                      key={property.id}
                      className={!active ? "opacity-75" : undefined}
                    >
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                          <span className="font-semibold">{property.name}</span>
                          {isCurrent && (
                            <Badge variant="secondary" className="text-[10px]">
                              Current
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground pl-5">
                          {property.address || "No address provided"}
                          <span>
                            {" "}
                            • Maint{" "}
                            {formatINR(
                              property.maintenanceFee ?? STANDARD_MAINTENANCE_FEE
                            )}
                          </span>
                          {property.upiId && (
                            <span className="text-tone-collected font-medium">
                              {" "}
                              • UPI QR Ready
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="inline-flex items-center gap-2">
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                          ) : (
                            <PillSwitch
                              checked={active}
                              onCheckedChange={(checked) =>
                                setPendingToggle({
                                  property,
                                  nextStatus: checked ? "Active" : "Inactive",
                                })
                              }
                              label={active ? "Active" : "Inactive"}
                              ariaLabel={`Toggle ${property.name} active state`}
                            />
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          {active && !isCurrent && (
                            <HoverTip text="Switch workspace to this property">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-xs"
                                onClick={() => {
                                  onSelectProperty(property.id);
                                  onOpenChange(false);
                                }}
                              >
                                Open
                              </Button>
                            </HoverTip>
                          )}
                          <HoverTip text="Edit property name, address, UPI QR, or settings">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${property.name}`}
                              onClick={() => {
                                onOpenChange(false);
                                onEditProperty(property);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </HoverTip>
                          {onDeleteProperty && (
                            <HoverTip
                              text={
                                canDeleteProperty?.(property)
                                  ? "Permanently delete this empty property"
                                  : "Open property with 0 spaces and 0 invoices to delete"
                              }
                            >
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Delete ${property.name}`}
                                disabled={!canDeleteProperty?.(property) || deleting}
                                onClick={() => setDeleteTarget(property)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </HoverTip>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        onOpenChange={(next) => {
          if (!next && !busyId) setPendingToggle(null);
        }}
        tone={pendingToggle?.nextStatus === "Inactive" ? "warn" : "up"}
        title={
          pendingToggle?.nextStatus === "Inactive"
            ? `Deactivate "${pendingToggle.property.name}"?`
            : `Activate "${pendingToggle?.property.name}"?`
        }
        description={
          pendingToggle?.nextStatus === "Inactive"
            ? "This property will be hidden from the workspace dropdown while all spaces and past invoices remain safely archived."
            : "This property will become visible in the active workspace property dropdown again."
        }
        cancelLabel="Cancel"
        confirmLabel={
          pendingToggle?.nextStatus === "Inactive"
            ? "Yes, Deactivate"
            : "Yes, Activate"
        }
        loading={Boolean(busyId)}
        onConfirm={confirmToggleStatus}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next && !deleting) setDeleteTarget(null);
        }}
        tone="down"
        icon={<Trash2 className="size-6" aria-hidden="true" />}
        title={<>Delete &ldquo;{deleteTarget?.name}&rdquo;?</>}
        description="This empty property (0 spaces and 0 invoices) will be permanently deleted. This action cannot be undone."
        cancelLabel="Cancel"
        confirmLabel="Yes, Delete"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </>
  );
}
