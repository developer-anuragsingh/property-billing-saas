"use client";

import { useState, type KeyboardEvent } from "react";
import { Check, Pencil, Plus, ReceiptText, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PillSwitch } from "@/components/ui/pill-switch";
import { InfoHint } from "@/components/ui/tooltip";
import { formatINR } from "@/lib/billing-math";
import type { DeductionPreset, SpaceDeductionRule } from "@/types/billing";

export const MAX_SPACE_DEDUCTIONS = 10;

const DEFAULT_QUICK_PRESETS: DeductionPreset[] = [
  { id: "preset-cleaning", label: "Common Area Cleaning (Cash Paid)", amount: 500 },
  { id: "preset-watchman", label: "Watchman / Security Cash Paid", amount: 700 },
  { id: "preset-diesel", label: "Generator Diesel Cash Paid", amount: 400 },
];

interface SpaceDeductionsSectionProps {
  rules: SpaceDeductionRule[];
  onChange: (next: SpaceDeductionRule[]) => void;
  propertyPresets?: DeductionPreset[];
  embedded?: boolean;
  onPendingInteractionChange?: (blockedReason: string | null) => void;
}

/**
 * Manages Layer-2 per-tenant recurring utility deductions with ON/OFF toggle,
 * inline Edit + confirmation, Delete + confirmation, and quick Property Presets.
 */
export function SpaceDeductionsSection({
  rules,
  onChange,
  propertyPresets,
  embedded = false,
  onPendingInteractionChange,
}: SpaceDeductionsSectionProps) {
  const [labelDraft, setLabelDraft] = useState("");
  const [amountDraft, setAmountDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingEdit, setPendingEdit] = useState<{
    id: string;
    oldLabel: string;
    oldAmount: number;
    nextLabel: string;
    nextAmount: number;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SpaceDeductionRule | null>(
    null
  );
  const [hint, setHint] = useState<string | null>(null);

  const presetsToShow =
    propertyPresets && propertyPresets.length > 0
      ? propertyPresets
      : DEFAULT_QUICK_PRESETS;

  function syncBlocked(
    nextEdit: typeof pendingEdit,
    nextDel: SpaceDeductionRule | null
  ) {
    if (nextDel) {
      onPendingInteractionChange?.(
        "Confirm or cancel the pending deduction removal first."
      );
    } else if (nextEdit) {
      onPendingInteractionChange?.(
        "Confirm or cancel your pending deduction update first."
      );
    } else {
      onPendingInteractionChange?.(null);
    }
  }

  function resetDraft() {
    setEditingId(null);
    setPendingEdit(null);
    setLabelDraft("");
    setAmountDraft("");
    setHint(null);
    syncBlocked(null, confirmDelete);
  }

  function startEdit(rule: SpaceDeductionRule) {
    setConfirmDelete(null);
    setPendingEdit(null);
    setEditingId(rule.id);
    setLabelDraft(rule.label);
    setAmountDraft(String(rule.amount));
    setHint(null);
    syncBlocked(null, null);
  }

  function handleCommitDraft() {
    const cleanLabel = labelDraft.trim();
    const parsedAmt = Math.round(Number(amountDraft));

    if (!cleanLabel) {
      setHint("Enter a deduction reason label (e.g., Common Area Cleaning).");
      return;
    }
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      setHint("Enter a deduction amount greater than ₹0.");
      return;
    }

    if (editingId) {
      const current = rules.find((r) => r.id === editingId);
      if (!current) {
        resetDraft();
        return;
      }
      if (current.label === cleanLabel && current.amount === parsedAmt) {
        resetDraft();
        return;
      }
      const editPending = {
        id: current.id,
        oldLabel: current.label,
        oldAmount: current.amount,
        nextLabel: cleanLabel.slice(0, 120),
        nextAmount: parsedAmt,
      };
      setPendingEdit(editPending);
      setHint(null);
      syncBlocked(editPending, null);
      return;
    }

    if (rules.length >= MAX_SPACE_DEDUCTIONS) {
      setHint(`Maximum ${MAX_SPACE_DEDUCTIONS} recurring deductions allowed per unit.`);
      return;
    }

    const newRule: SpaceDeductionRule = {
      id: `ded-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel.slice(0, 120),
      amount: parsedAmt,
      active: true,
    };
    onChange([...rules, newRule]);
    resetDraft();
  }

  function handleConfirmEdit() {
    if (!pendingEdit) return;
    onChange(
      rules.map((r) =>
        r.id === pendingEdit.id
          ? {
              ...r,
              label: pendingEdit.nextLabel,
              amount: pendingEdit.nextAmount,
            }
          : r
      )
    );
    resetDraft();
  }

  function handleConfirmDelete() {
    if (!confirmDelete) return;
    if (editingId === confirmDelete.id) {
      setEditingId(null);
      setLabelDraft("");
      setAmountDraft("");
    }
    onChange(rules.filter((r) => r.id !== confirmDelete.id));
    setConfirmDelete(null);
    setHint(null);
    syncBlocked(pendingEdit, null);
  }

  function handleToggleActive(id: string, checked: boolean) {
    onChange(rules.map((r) => (r.id === id ? { ...r, active: checked } : r)));
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      if (labelDraft.trim() || amountDraft.trim()) {
        e.preventDefault();
        handleCommitDraft();
      }
    } else if (e.key === "Escape" && editingId) {
      e.preventDefault();
      resetDraft();
    }
  }

  const activeCount = rules.filter((r) => r.active).length;

  return (
    <div
      className={
        embedded
          ? "space-y-2.5"
          : "space-y-2.5 rounded-xl border border-border/70 bg-muted/20 p-3"
      }
    >
      {!embedded && (
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="space-ded-label"
            className="inline-flex items-center gap-1"
          >
            <span>Monthly Utility Deductions (Optional)</span>
            <InfoHint text="Fixed monthly expenses paid in cash by this tenant (e.g., cleaning/househelp) automatically reduced from their Utility Bill when toggled ON." />
          </Label>
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {activeCount} ON / {rules.length} saved
          </span>
        </div>
      )}

      {rules.length > 0 && (
        <div className="space-y-1.5">
          {rules.map((rule) => {
            const isEditing = editingId === rule.id;
            const isDeleting = confirmDelete?.id === rule.id;
            return (
              <div
                key={rule.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                  isEditing
                    ? "border-primary/60 bg-primary/8"
                    : isDeleting
                      ? "border-destructive/50 bg-destructive/8"
                      : rule.active
                        ? "border-tone-collected-accent/30 bg-card"
                        : "border-border/70 bg-muted/35 opacity-80"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <ReceiptText className="h-3.5 w-3.5 text-tone-collected shrink-0" />
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground truncate max-w-52">
                      {rule.label}
                    </div>
                    <div className="font-mono text-[11px] text-tone-collected">
                      -{formatINR(rule.amount)} / month
                    </div>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <PillSwitch
                    checked={rule.active}
                    onCheckedChange={(checked) =>
                      handleToggleActive(rule.id, checked)
                    }
                    label={rule.active ? "ON" : "OFF"}
                    ariaLabel={`Toggle ${rule.label}`}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    title={`Edit ${rule.label}`}
                    aria-label={`Edit ${rule.label}`}
                    onClick={() => startEdit(rule)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                    title={`Delete ${rule.label}`}
                    aria-label={`Delete ${rule.label}`}
                    onClick={() => {
                      setPendingEdit(null);
                      setConfirmDelete(rule);
                      syncBlocked(null, rule);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {confirmDelete && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-destructive font-medium">
            Remove <strong>{confirmDelete.label}</strong> (-
            {formatINR(confirmDelete.amount)})?
          </span>
          <div className="inline-flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs"
              onClick={() => {
                setConfirmDelete(null);
                syncBlocked(pendingEdit, null);
              }}
            >
              Keep
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              className="h-7 px-2.5 text-xs"
              onClick={handleConfirmDelete}
            >
              Confirm Remove
            </Button>
          </div>
        </div>
      )}

      {pendingEdit && (
        <div className="rounded-lg border border-primary/40 bg-primary/10 p-2.5 space-y-2 text-xs">
          <div className="font-medium text-foreground">
            Confirm deduction update:{" "}
            <span className="text-muted-foreground">
              {pendingEdit.oldLabel} (-{formatINR(pendingEdit.oldAmount)})
            </span>{" "}
            →{" "}
            <strong>
              {pendingEdit.nextLabel} (-{formatINR(pendingEdit.nextAmount)})
            </strong>
          </div>
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs"
              onClick={() => {
                setPendingEdit(null);
                syncBlocked(null, confirmDelete);
              }}
            >
              Keep Editing
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={handleConfirmEdit}
            >
              <Check className="mr-1 h-3 w-3" />
              Confirm Update
            </Button>
          </div>
        </div>
      )}

      {!editingId && presetsToShow.length > 0 && rules.length < MAX_SPACE_DEDUCTIONS && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-muted-foreground">Quick presets:</span>
          {presetsToShow.slice(0, 4).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setLabelDraft(preset.label);
                setAmountDraft(preset.amount > 0 ? String(preset.amount) : "");
                setHint(null);
              }}
              className="rounded-full border border-border/80 bg-card px-2 py-0.5 text-[11px] font-medium hover:border-primary/50 hover:text-primary transition-colors cursor-pointer"
            >
              + {preset.label}
              {preset.amount > 0 ? ` (${formatINR(preset.amount)})` : ""}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-[1fr_130px_auto] gap-2">
        <Input
          id="space-ded-label"
          type="text"
          maxLength={120}
          disabled={!editingId && rules.length >= MAX_SPACE_DEDUCTIONS}
          placeholder={
            editingId
              ? "Update deduction reason"
              : "Reason (e.g., Common area cleaning cash)"
          }
          value={labelDraft}
          onChange={(e) => {
            setLabelDraft(e.target.value);
            if (hint) setHint(null);
          }}
          onKeyDown={handleKeyDown}
        />
        <Input
          id="space-ded-amount"
          type="number"
          min={1}
          step="1"
          disabled={!editingId && rules.length >= MAX_SPACE_DEDUCTIONS}
          placeholder="Amount (₹)"
          value={amountDraft}
          onChange={(e) => {
            setAmountDraft(e.target.value);
            if (hint) setHint(null);
          }}
          onKeyDown={handleKeyDown}
        />
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 h-9"
            disabled={
              (!labelDraft.trim() && !amountDraft.trim()) ||
              (!editingId && rules.length >= MAX_SPACE_DEDUCTIONS)
            }
            onClick={handleCommitDraft}
          >
            {editingId ? (
              <>
                <Check className="h-3.5 w-3.5 mr-1" />
                Update
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add
              </>
            )}
          </Button>
          {editingId && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0"
              title="Cancel deduction edit"
              aria-label="Cancel deduction edit"
              onClick={resetDraft}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>

      {hint && <p className="text-[11px] font-medium text-destructive">{hint}</p>}
    </div>
  );
}
