"use client";

import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  Tag,
  Trash2,
  X,
} from "lucide-react";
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
import type { DeductionPreset, Property, PropertyStatus } from "@/types/billing";

const COMMON_DEDUCTION_PRESETS: DeductionPreset[] = [
  { id: "preset-cleaning", label: "Common Area Cleaning (Cash Paid)", amount: 500 },
  { id: "preset-watchman", label: "Watchman / Security Cash Paid", amount: 700 },
  { id: "preset-diesel", label: "Generator Diesel Cash Paid", amount: 400 },
];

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
    deductionPresets: DeductionPreset[];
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
  const [deductionPresets, setDeductionPresets] = useState<DeductionPreset[]>(
    () => property?.deductionPresets ?? []
  );
  const [presetLabelDraft, setPresetLabelDraft] = useState("");
  const [presetAmtDraft, setPresetAmtDraft] = useState("");
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);
  const [confirmDeletePreset, setConfirmDeletePreset] =
    useState<DeductionPreset | null>(null);
  const [presetHint, setPresetHint] = useState<string | null>(null);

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
      deductionPresets: DeductionPreset[];
    };
    changes: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function resetPresetDraft() {
    setEditingPresetId(null);
    setPresetLabelDraft("");
    setPresetAmtDraft("");
    setPresetHint(null);
  }

  function handleCommitPreset() {
    const cleanLabel = presetLabelDraft.trim();
    const parsedAmt = Math.max(0, Math.round(Number(presetAmtDraft) || 0));
    if (!cleanLabel) {
      setPresetHint("Enter a preset name (e.g., Common Area Cleaning).");
      return;
    }
    if (editingPresetId) {
      setDeductionPresets((prev) =>
        prev.map((p) =>
          p.id === editingPresetId
            ? { ...p, label: cleanLabel.slice(0, 120), amount: parsedAmt }
            : p
        )
      );
      resetPresetDraft();
      return;
    }
    if (deductionPresets.length >= 12) {
      setPresetHint("Maximum 12 deduction presets allowed per property.");
      return;
    }
    setDeductionPresets((prev) => [
      ...prev,
      {
        id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label: cleanLabel.slice(0, 120),
        amount: parsedAmt,
      },
    ]);
    resetPresetDraft();
  }

  async function executeSave(payload: {
    name: string;
    address: string;
    status: PropertyStatus;
    maintenanceFee: number;
    upiId: string;
    upiPayeeName: string;
    deductionPresets: DeductionPreset[];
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

    if (confirmDeletePreset) {
      setError("Confirm or cancel the pending preset removal first.");
      return;
    }

    const payload = {
      name: name.trim(),
      address: address.trim(),
      status,
      maintenanceFee: Math.round(parsedMaint),
      upiId: trimmedUpi,
      upiPayeeName: upiPayeeName.trim(),
      deductionPresets,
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
      const prevPresetSig = (property.deductionPresets ?? [])
        .map((p) => `${p.label}:${p.amount}`)
        .join("|");
      const nextPresetSig = payload.deductionPresets
        .map((p) => `${p.label}:${p.amount}`)
        .join("|");
      if (prevPresetSig !== nextPresetSig) {
        changes.push(
          `Deduction Presets: ${property.deductionPresets?.length ?? 0} → ${payload.deductionPresets.length} saved`
        );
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
        <DialogHeader className="border-b border-[var(--cb-line)] pb-3.5">
          <div className="flex items-start gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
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
              <div className="rounded-[18px] border border-[color-mix(in_srgb,var(--cb-warn)_30%,transparent)] bg-[var(--cb-warn-soft)]/55 p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--cb-warn)]">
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
                <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Back to Edit
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() => void executeSave(pendingSave.payload)}
              >
                {saving ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
                )}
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

          <div className="rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-4 space-y-3">
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <QrCode className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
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

          <div className="rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
                <span>Deduction Presets Catalog (Optional)</span>
                <InfoHint text="Reusable deduction templates (e.g., Cleaning Cash Paid) for fast 1-click assignment to tenants or bills." />
              </div>
              {deductionPresets.length === 0 && (
                <button
                  type="button"
                  onClick={() => setDeductionPresets(COMMON_DEDUCTION_PRESETS)}
                  className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                >
                  + Load Common Defaults
                </button>
              )}
            </div>

            {deductionPresets.length > 0 && (
              <div className="space-y-1.5">
                {deductionPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-2.5 py-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium truncate">{preset.label}</span>
                      <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                        {preset.amount > 0 ? formatINR(preset.amount) : "Custom ₹"}
                      </span>
                    </div>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        title={`Edit ${preset.label}`}
                        onClick={() => {
                          setConfirmDeletePreset(null);
                          setEditingPresetId(preset.id);
                          setPresetLabelDraft(preset.label);
                          setPresetAmtDraft(
                            preset.amount > 0 ? String(preset.amount) : ""
                          );
                        }}
                      >
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-destructive hover:text-destructive"
                        title={`Delete ${preset.label}`}
                        onClick={() => setConfirmDeletePreset(preset)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {confirmDeletePreset && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-destructive font-medium">
                  Remove preset <strong>{confirmDeletePreset.label}</strong>?
                </span>
                <div className="inline-flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-6 px-2 text-xs"
                    onClick={() => setConfirmDeletePreset(null)}
                  >
                    Keep
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    className="h-6 px-2 text-xs"
                    onClick={() => {
                      if (editingPresetId === confirmDeletePreset.id) {
                        resetPresetDraft();
                      }
                      setDeductionPresets((prev) =>
                        prev.filter((p) => p.id !== confirmDeletePreset.id)
                      );
                      setConfirmDeletePreset(null);
                    }}
                  >
                    Confirm
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-[1fr_92px_auto] gap-1.5">
              <Input
                type="text"
                maxLength={120}
                placeholder="Preset name (e.g., Cleaning)"
                value={presetLabelDraft}
                onChange={(e) => {
                  setPresetLabelDraft(e.target.value);
                  if (presetHint) setPresetHint(null);
                }}
              />
              <Input
                type="number"
                min={0}
                step="1"
                placeholder="₹ (opt.)"
                value={presetAmtDraft}
                onChange={(e) => setPresetAmtDraft(e.target.value)}
              />
              <div className="inline-flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 px-2.5"
                  disabled={!presetLabelDraft.trim()}
                  onClick={handleCommitPreset}
                >
                  {editingPresetId ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                </Button>
                {editingPresetId && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-9 w-8"
                    onClick={resetPresetDraft}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
            {presetHint && (
              <p className="text-[11px] text-destructive">{presetHint}</p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-4">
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
            <div className="rounded-[18px] border border-[color-mix(in_srgb,var(--cb-down)_26%,transparent)] bg-[var(--cb-down-soft)]/50 p-4 space-y-2">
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
              <X className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Cancel
            </Button>
            <Button type="submit" disabled={saving || deleting}>
              {saving ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="mr-1.5 h-4 w-4" aria-hidden="true" />
              )}
              {property ? "Save Changes" : "Create Property"}
            </Button>
          </DialogFooter>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
