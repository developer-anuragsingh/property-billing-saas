"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Building2, Loader2, Trash2 } from "lucide-react";
import { InfoHint } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PillSwitch } from "@/components/ui/pill-switch";
import { STANDARD_MAINTENANCE_FEE, formatINR } from "@/lib/billing-math";
import { isValidUpiId } from "@/lib/export-utils";
import type { Property, PropertyStatus } from "@/types/billing";

interface PropertyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  property?: Property | null;
  canDelete?: boolean;
  onSave: (data: {
    name: string;
    address: string;
    status: PropertyStatus;
    maintenanceFee: number;
    upiId: string;
    upiPayeeName: string;
  }) => Promise<void>;
  onDelete?: (propertyId: string) => Promise<void>;
}

export function PropertyModal({
  open,
  onOpenChange,
  property,
  canDelete = false,
  onSave,
  onDelete,
}: PropertyModalProps) {
  const [name, setName] = useState(property?.name ?? "");
  const [address, setAddress] = useState(property?.address ?? "");
  const [status, setStatus] = useState<PropertyStatus>(
    property?.status === "Inactive" ? "Inactive" : "Active"
  );
  const [maintenanceFee, setMaintenanceFee] = useState(
    String(property?.maintenanceFee ?? STANDARD_MAINTENANCE_FEE)
  );
  const [upiId, setUpiId] = useState(property?.upiId ?? "");
  const [upiPayeeName, setUpiPayeeName] = useState(
    property?.upiPayeeName ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingSave, setPendingSave] = useState<{
    payload: {
      name: string;
      address: string;
      status: PropertyStatus;
      maintenanceFee: number;
      upiId: string;
      upiPayeeName: string;
    };
    changes: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function executeSave(payload: {
    name: string;
    address: string;
    status: PropertyStatus;
    maintenanceFee: number;
    upiId: string;
    upiPayeeName: string;
  }) {
    setError(null);
    setSaving(true);
    try {
      await onSave(payload);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save property.");
      setPendingSave(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Property name is required.");
      return;
    }
    const parsedMaint = Number(maintenanceFee);
    if (!Number.isFinite(parsedMaint) || parsedMaint < 0) {
      setError("Default maintenance fee must be 0 or greater.");
      return;
    }
    const trimmedUpi = upiId.trim();
    if (trimmedUpi && !isValidUpiId(trimmedUpi)) {
      setError("Enter a valid UPI ID (e.g., name@okaxis or 9876543210@ybl).");
      return;
    }

    const payload = {
      name: name.trim(),
      address: address.trim(),
      status,
      maintenanceFee: Math.round(parsedMaint),
      upiId: trimmedUpi,
      upiPayeeName: upiPayeeName.trim(),
    };

    if (property) {
      const changes: string[] = [];
      if (property.name.trim() !== payload.name) {
        changes.push(`Name: ${property.name} → ${payload.name}`);
      }
      if ((property.address ?? "").trim() !== payload.address) {
        changes.push(
          `Address: ${property.address || "—"} → ${payload.address || "—"}`
        );
      }
      const prevMaint = property.maintenanceFee ?? STANDARD_MAINTENANCE_FEE;
      if (prevMaint !== payload.maintenanceFee) {
        changes.push(
          `Maintenance / Space: ${formatINR(prevMaint)} → ${formatINR(payload.maintenanceFee)}`
        );
      }
      if ((property.upiId ?? "").trim() !== payload.upiId) {
        changes.push(
          `UPI ID: ${property.upiId || "—"} → ${payload.upiId || "—"}`
        );
      }
      if ((property.upiPayeeName ?? "").trim() !== payload.upiPayeeName) {
        changes.push(
          `UPI Payee Name: ${property.upiPayeeName || "—"} → ${payload.upiPayeeName || "—"}`
        );
      }
      const prevStatus: PropertyStatus =
        property.status === "Inactive" ? "Inactive" : "Active";
      if (prevStatus !== payload.status) {
        changes.push(`Visibility Status: ${prevStatus} → ${payload.status}`);
      }

      if (changes.length === 0) {
        onOpenChange(false);
        return;
      }
      setError(null);
      setPendingSave({ payload, changes });
      return;
    }

    await executeSave(payload);
  }

  async function handleDelete() {
    if (!property || !onDelete || !canDelete) return;
    setError(null);
    setDeleting(true);
    try {
      await onDelete(property.id);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete property.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
        <DialogHeader className="border-b border-border/60 pb-3">
          <div className="flex items-start gap-3 pr-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-1.5">
                <span>
                  {pendingSave
                    ? `Confirm Changes to "${property?.name}"`
                    : property
                      ? "Edit Property"
                      : "Add New Property"}
                </span>
                <InfoHint text="Properties keep separate spaces directories, sub-meters, and monthly ledgers." />
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                {pendingSave
                  ? "Review the changes below before updating this existing property."
                  : "Each property maintains its own spaces directory, sub-meter readings, and monthly ledgers."}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>
        {pendingSave ? (
          <div className="flex flex-col flex-1 min-h-0 gap-4">
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
              <div className="rounded-xl border border-tone-outstanding-accent/35 bg-tone-outstanding-accent/10 p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-tone-outstanding">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>You are updating existing property settings:</span>
                </div>
                <ul className="space-y-1.5 pl-6 list-disc text-xs text-foreground">
                  {pendingSave.changes.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setPendingSave(null)}
              >
                Back to Edit
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => void executeSave(pendingSave.payload)}
              >
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirm &amp; Save
              </Button>
            </DialogFooter>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 gap-3">
          <div className="flex-1 min-h-0 overflow-y-auto space-y-3.5 pr-1">
          <div className="space-y-1.5">
            <Label htmlFor="property-name">Property / Building Name</Label>
            <Input
              id="property-name"
              required
              placeholder="e.g., Sunrise Commercial Plaza"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="property-address">Address (Optional)</Label>
            <Input
              id="property-address"
              placeholder="e.g., MG Road, Sector 14"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="rounded-xl border border-border/80 bg-muted/25 p-3.5 space-y-3">
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <span>Billing &amp; UPI QR Settings</span>
              <InfoHint text="Sets this property's default maintenance fee and prints a scannable UPI QR code on tenant PDFs." />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="property-maint" className="text-xs">
                  Maintenance / Space (₹)
                </Label>
                <Input
                  id="property-maint"
                  type="number"
                  min={0}
                  step="1"
                  required
                  value={maintenanceFee}
                  onChange={(e) => setMaintenanceFee(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="property-upi" className="text-xs">
                  UPI ID (PDF QR)
                </Label>
                <Input
                  id="property-upi"
                  type="text"
                  maxLength={120}
                  placeholder="e.g., landlord@okaxis"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="property-upi-name" className="text-xs">
                UPI Payee Name (Optional)
              </Label>
              <Input
                id="property-upi-name"
                type="text"
                maxLength={150}
                placeholder={name.trim() || "e.g., Sunrise Commercial Plaza"}
                value={upiPayeeName}
                onChange={(e) => setUpiPayeeName(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/35 p-3.5">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <span>
                  {status === "Active" ? "Active Property" : "Inactive Property"}
                </span>
                <InfoHint text="Inactive properties are hidden from the dropdown without deleting any bills or tenants." />
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                {status === "Active"
                  ? "Shown in the property dropdown and quick jump."
                  : "Hidden from the property dropdown (data stays safe)."}
              </div>
            </div>
            <PillSwitch
              checked={status === "Active"}
              onCheckedChange={(checked) =>
                setStatus(checked ? "Active" : "Inactive")
              }
              label={status}
              ariaLabel="Toggle property active status"
            />
          </div>

          {property && onDelete && (
            <div className="rounded-xl border border-tone-danger-accent/25 bg-tone-danger-accent/5 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-tone-danger">
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Property</span>
                    <InfoHint text="Safety guard: you can only permanently delete a property with 0 spaces and 0 invoices." />
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {canDelete
                      ? "This property has 0 spaces and 0 invoices and can be safely deleted."
                      : "Only empty properties (0 spaces and 0 invoices) can be deleted."}
                  </div>
                </div>
                {!confirmingDelete ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!canDelete || saving || deleting}
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5 text-destructive" />
                    Delete
                  </Button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={deleting}
                      onClick={() => setConfirmingDelete(false)}
                    >
                      Keep
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={deleting}
                      onClick={handleDelete}
                    >
                      {deleting && (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      )}
                      Confirm
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving || deleting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving || deleting}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {property ? "Save Changes" : "Create Property"}
            </Button>
          </DialogFooter>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
