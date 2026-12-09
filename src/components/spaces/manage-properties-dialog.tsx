"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Building2,
  Loader2,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { HoverTip, InfoHint } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
      <DialogContent className="sm:max-w-3xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
        <DialogHeader className="border-b border-border/60 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3 pr-8">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                <SlidersHorizontal className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="flex items-center gap-1.5">
                  <span>Manage Properties</span>
                  <InfoHint text="Switch properties between Active and Inactive, or edit their name and address." />
                </DialogTitle>
                <DialogDescription className="mt-0.5">
                  Activate or archive properties without deleting any spaces or historical billing data.
                </DialogDescription>
              </div>
            </div>
            <HoverTip text="Create another commercial building or complex">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onNewProperty();
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                New Property
              </Button>
            </HoverTip>
          </div>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs
            value={filter}
            onValueChange={(v) => setFilter(v as "all" | "active" | "inactive")}
          >
            <TabsList>
              <TabsTrigger value="all">All ({counts.total})</TabsTrigger>
              <TabsTrigger value="active">Active ({counts.active})</TabsTrigger>
              <TabsTrigger value="inactive">
                Inactive ({counts.inactive})
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <span className="text-xs text-muted-foreground">
            {counts.active} shown in dropdown
          </span>
        </div>

        {error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        {visibleProperties.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            {filter === "all"
              ? "No properties created yet."
              : `No ${filter} properties found.`}
          </div>
        ) : (
          <div className="rounded-xl border border-border/80 bg-card overflow-auto min-h-0 flex-1">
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

      <Dialog
        open={Boolean(pendingToggle)}
        onOpenChange={(next) => {
          if (!next && !busyId) setPendingToggle(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="border-b border-border/60 pb-3">
            <div className="flex items-start gap-3 pr-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tone-outstanding-accent/15 text-tone-outstanding ring-1 ring-tone-outstanding-accent/30">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>
                  {pendingToggle?.nextStatus === "Inactive"
                    ? `Deactivate "${pendingToggle.property.name}"?`
                    : `Activate "${pendingToggle?.property.name}"?`}
                </DialogTitle>
                <DialogDescription className="mt-1">
                  {pendingToggle?.nextStatus === "Inactive"
                    ? "This property will be hidden from the workspace dropdown while all spaces and past invoices remain safely archived."
                    : "This property will become visible in the active workspace property dropdown again."}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={Boolean(busyId)}
              onClick={() => setPendingToggle(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={Boolean(busyId)}
              onClick={() => void confirmToggleStatus()}
            >
              {Boolean(busyId) && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Confirm Status Change
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="border-b border-border/60 pb-3">
            <div className="flex items-start gap-3 pr-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>Delete &ldquo;{deleteTarget?.name}&rdquo;?</DialogTitle>
                <DialogDescription className="mt-1">
                  This empty property (0 spaces and 0 invoices) will be
                  permanently deleted. This action cannot be undone.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void confirmDelete()}
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
