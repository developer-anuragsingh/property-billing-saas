"use client";

import { useMemo, useState } from "react";
import { Building2, Loader2, Pencil, Plus } from "lucide-react";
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
}: ManagePropertiesDialogProps) {
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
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

  async function handleToggle(property: Property, checked: boolean) {
    setError(null);
    setBusyId(property.id);
    try {
      await onToggleStatus(property, checked ? "Active" : "Inactive");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update property status."
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Manage Properties
              </DialogTitle>
              <DialogDescription>
                Activate or deactivate properties. Inactive properties are hidden from
                the property dropdown and quick jump without deleting any data.
              </DialogDescription>
            </div>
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
          <div className="rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Property</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Dropdown Visibility</TableHead>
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
                          <span className="font-semibold">{property.name}</span>
                          {isCurrent && (
                            <Badge variant="secondary" className="text-[10px]">
                              Current
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {property.address || "No address provided"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={active ? "default" : "outline"}>
                          {active ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="inline-flex items-center gap-2">
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                          ) : (
                            <PillSwitch
                              checked={active}
                              onCheckedChange={(checked) =>
                                void handleToggle(property, checked)
                              }
                              ariaLabel={`Toggle ${property.name} active state`}
                              title={
                                active
                                  ? "Active — visible in dropdown. Click to deactivate."
                                  : "Inactive — hidden from dropdown. Click to activate."
                              }
                            />
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          {active && !isCurrent && (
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
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Edit property"
                            onClick={() => {
                              onOpenChange(false);
                              onEditProperty(property);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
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
  );
}
