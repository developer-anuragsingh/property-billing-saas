"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  Check,
  Loader2,
  Pencil,
  Plus,
  Store,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { InfoHint } from "@/components/ui/tooltip";
import { PillSwitch } from "@/components/ui/pill-switch";
import { SpaceDeductionsSection } from "@/components/spaces/space-deductions-section";
import {
  MAX_WHATSAPP_PHONES_PER_SPACE,
  resolveSpaceWhatsAppContacts,
  serializeSpacePhones,
  validateWhatsAppPhone,
  type ResolvedWhatsAppContact,
} from "@/lib/export-utils";
import { formatINR } from "@/lib/billing-math";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  DeductionPreset,
  Space,
  SpaceDeductionRule,
  SpaceInput,
  SpaceStatus,
  SpaceType,
} from "@/types/billing";

interface SpaceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  space?: Space | null;
  propertyPresets?: DeductionPreset[];
  onSave: (input: SpaceInput) => Promise<void>;
  onDelete?: (spaceId: string) => Promise<void>;
}

interface PendingContactEdit {
  oldDigits: string;
  oldName: string;
  oldDisplay: string;
  next: ResolvedWhatsAppContact;
}

interface PendingSpaceSave {
  payload: SpaceInput;
  changes: string[];
}

function describeSpaceChanges(
  original: Space,
  initialContacts: ResolvedWhatsAppContact[],
  next: SpaceInput,
  nextContacts: ResolvedWhatsAppContact[]
): string[] {
  const changes: string[] = [];
  if (original.type !== next.type) {
    changes.push(`Unit Type: ${original.type} → ${next.type}`);
  }
  if (original.shop.trim() !== next.shop) {
    changes.push(`Space No.: #${original.shop} → #${next.shop}`);
  }
  if (original.businessName.trim() !== next.businessName) {
    changes.push(
      `Business Name: ${original.businessName} → ${next.businessName}`
    );
  }
  if (original.name.trim() !== next.name) {
    changes.push(`Tenant / Owner: ${original.name} → ${next.name}`);
  }
  if (original.monthlyRent !== next.monthlyRent) {
    changes.push(
      `Monthly Rent: ${formatINR(original.monthlyRent)} → ${formatINR(next.monthlyRent)}`
    );
  }
  if (original.lastReading !== next.lastReading) {
    changes.push(
      `Last Meter: ${original.lastReading} kWh → ${next.lastReading} kWh`
    );
  }
  if (original.status !== next.status) {
    changes.push(`Status: ${original.status} → ${next.status}`);
  }
  if ((original.startDate ?? "") !== next.startDate) {
    changes.push(
      `Lease Start Date: ${original.startDate || "Not set"} → ${next.startDate || "Cleared"}`
    );
  }
  if ((original.endDate ?? "") !== next.endDate) {
    changes.push(
      `Lease End Date: ${original.endDate || "Open-ended"} → ${next.endDate || "Open-ended (Cleared)"}`
    );
  }

  const prevSig = initialContacts
    .map((c) => `${c.name}:${c.digits}`)
    .join("|");
  const nextSig = nextContacts
    .map((c) => `${c.name}:${c.digits}`)
    .join("|");
  if (prevSig !== nextSig) {
    changes.push(
      `WhatsApp Contacts: ${initialContacts.length} → ${nextContacts.length} saved (${
        nextContacts.length === 0
          ? "cleared"
          : nextContacts.map((c) => `${c.name} (${c.display})`).join(", ")
      })`
    );
  }

  const prevDedSig = (original.recurringDeductions ?? [])
    .map((d) => `${d.label}:${d.amount}:${d.active}`)
    .join("|");
  const nextDedSig = (next.recurringDeductions ?? [])
    .map((d) => `${d.label}:${d.amount}:${d.active}`)
    .join("|");
  if (prevDedSig !== nextDedSig) {
    const activeDeds = (next.recurringDeductions ?? []).filter((d) => d.active);
    changes.push(
      `Monthly Deductions: ${original.recurringDeductions?.length ?? 0} → ${next.recurringDeductions?.length ?? 0} saved (${
        activeDeds.length === 0
          ? "none ON"
          : activeDeds.map((d) => `${d.label} -${formatINR(d.amount)}`).join(", ")
      })`
    );
  }

  return changes;
}

export function SpaceModal({
  open,
  onOpenChange,
  space,
  propertyPresets,
  onSave,
  onDelete,
}: SpaceModalProps) {
  const [initialContacts] = useState<ResolvedWhatsAppContact[]>(() =>
    resolveSpaceWhatsAppContacts(space ?? undefined)
  );
  const [type, setType] = useState<SpaceType>(space?.type ?? "Office");
  const [shop, setShop] = useState(space?.shop ?? "");
  const [businessName, setBusinessName] = useState(space?.businessName ?? "");
  const [name, setName] = useState(space?.name ?? "");
  const [contacts, setContacts] = useState<ResolvedWhatsAppContact[]>(
    initialContacts
  );
  const [recurringDeductions, setRecurringDeductions] = useState<
    SpaceDeductionRule[]
  >(() => space?.recurringDeductions ?? []);
  const [deductionBlockedReason, setDeductionBlockedReason] = useState<
    string | null
  >(null);
  const [contactNameDraft, setContactNameDraft] = useState("");
  const [phoneDraft, setPhoneDraft] = useState("");
  const [editingContactDigits, setEditingContactDigits] = useState<string | null>(
    null
  );
  const [pendingContactEdit, setPendingContactEdit] =
    useState<PendingContactEdit | null>(null);
  const [confirmDeleteContact, setConfirmDeleteContact] =
    useState<ResolvedWhatsAppContact | null>(null);
  const [phoneHint, setPhoneHint] = useState<string | null>(null);

  const [monthlyRent, setMonthlyRent] = useState(
    space ? String(space.monthlyRent) : ""
  );
  const [startDate, setStartDate] = useState(space?.startDate ?? "");
  const [hasLeaseEndDate, setHasLeaseEndDate] = useState(
    Boolean(space?.endDate?.trim())
  );
  const [endDate, setEndDate] = useState(space?.endDate ?? "");
  const [lastReading, setLastReading] = useState(
    space ? String(space.lastReading) : "0"
  );
  const [status, setStatus] = useState<SpaceStatus>(space?.status ?? "Active");

  const [pendingSave, setPendingSave] = useState<PendingSpaceSave | null>(null);
  const [confirmingDeleteSpace, setConfirmingDeleteSpace] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingSpace, setDeletingSpace] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetContactDraft() {
    setEditingContactDigits(null);
    setPendingContactEdit(null);
    setContactNameDraft("");
    setPhoneDraft("");
    setPhoneHint(null);
  }

  function startEditContact(entry: ResolvedWhatsAppContact) {
    setConfirmDeleteContact(null);
    setPendingContactEdit(null);
    setEditingContactDigits(entry.digits);
    setContactNameDraft(entry.name);
    setPhoneDraft(entry.display);
    setPhoneHint(null);
  }

  function validateDraftContact(): {
    action: "none" | "add" | "edit";
    contact?: ResolvedWhatsAppContact;
  } | null {
    const rawPhone = phoneDraft.trim();
    const rawPerson = contactNameDraft.trim();

    if (!rawPhone && !rawPerson) {
      if (editingContactDigits) {
        setPhoneHint("Finish editing this contact or click Cancel.");
        return null;
      }
      setPhoneHint(null);
      return { action: "none" };
    }

    if (!rawPhone && rawPerson) {
      setPhoneHint(
        "Enter a mobile number for this contact or clear the contact name."
      );
      return null;
    }

    if (!editingContactDigits && contacts.length >= MAX_WHATSAPP_PHONES_PER_SPACE) {
      setPhoneHint(
        `You can add up to ${MAX_WHATSAPP_PHONES_PER_SPACE} WhatsApp contacts per unit.`
      );
      return null;
    }

    const validation = validateWhatsAppPhone(rawPhone);
    if (!validation.valid || !validation.digits || !validation.display) {
      setPhoneHint(validation.error ?? "Enter a valid mobile number.");
      return null;
    }

    const duplicate = contacts.some(
      (c) =>
        c.digits === validation.digits &&
        c.digits !== editingContactDigits
    );
    if (duplicate) {
      setPhoneHint("This mobile number is already added.");
      return null;
    }

    const resolvedPersonName =
      rawPerson ||
      (contacts.length === 0 && !editingContactDigits ? name.trim() : "");

    if (!resolvedPersonName) {
      setPhoneHint("Enter the contact person name for this mobile number.");
      return null;
    }

    return {
      action: editingContactDigits ? "edit" : "add",
      contact: {
        name: resolvedPersonName.slice(0, 80),
        digits: validation.digits,
        display: validation.display,
      },
    };
  }

  function commitContactDraft() {
    const result = validateDraftContact();
    if (!result || result.action === "none" || !result.contact) return;

    if (result.action === "edit" && editingContactDigits) {
      const current = contacts.find((c) => c.digits === editingContactDigits);
      if (
        current &&
        current.name === result.contact.name &&
        current.digits === result.contact.digits
      ) {
        resetContactDraft();
        return;
      }
      if (current) {
        setPendingContactEdit({
          oldDigits: current.digits,
          oldName: current.name,
          oldDisplay: current.display,
          next: result.contact,
        });
        setPhoneHint(null);
        return;
      }
    }

    setContacts((prev) => [...prev, result.contact!]);
    resetContactDraft();
  }

  function confirmContactEdit() {
    if (!pendingContactEdit) return;
    setContacts((prev) =>
      prev.map((c) =>
        c.digits === pendingContactEdit.oldDigits ? pendingContactEdit.next : c
      )
    );
    resetContactDraft();
  }

  function confirmRemoveContact() {
    if (!confirmDeleteContact) return;
    if (editingContactDigits === confirmDeleteContact.digits) {
      resetContactDraft();
    }
    setContacts((prev) =>
      prev.filter((c) => c.digits !== confirmDeleteContact.digits)
    );
    setConfirmDeleteContact(null);
    setPhoneHint(null);
  }

  function handleDraftKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      if (phoneDraft.trim() || contactNameDraft.trim()) {
        e.preventDefault();
        commitContactDraft();
      }
    } else if (e.key === "Escape" && editingContactDigits) {
      e.preventDefault();
      resetContactDraft();
    }
  }

  async function executeSave(payload: SpaceInput) {
    setError(null);
    setSaving(true);
    try {
      await onSave(payload);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save space.");
      setPendingSave(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsedRent = Number(monthlyRent);
    const parsedReading = Number(lastReading);

    if (!shop.trim() || !businessName.trim() || !name.trim()) {
      setError("Space number, business name, and contact name are required.");
      return;
    }
    if (pendingContactEdit) {
      setError("Confirm or cancel your pending WhatsApp contact update first.");
      return;
    }
    if (confirmDeleteContact) {
      setError("Confirm or cancel the pending WhatsApp contact removal first.");
      return;
    }
    if (deductionBlockedReason) {
      setError(deductionBlockedReason);
      return;
    }

    const draftCheck = validateDraftContact();
    if (!draftCheck) return;

    let finalContacts = contacts;
    if (draftCheck.action === "add" && draftCheck.contact) {
      finalContacts = [...contacts, draftCheck.contact];
      setContacts(finalContacts);
      resetContactDraft();
    } else if (
      draftCheck.action === "edit" &&
      draftCheck.contact &&
      editingContactDigits
    ) {
      const current = contacts.find((c) => c.digits === editingContactDigits);
      if (
        current &&
        (current.name !== draftCheck.contact.name ||
          current.digits !== draftCheck.contact.digits)
      ) {
        setPendingContactEdit({
          oldDigits: current.digits,
          oldName: current.name,
          oldDisplay: current.display,
          next: draftCheck.contact,
        });
        setError("Confirm or cancel your WhatsApp contact edit first.");
        return;
      }
      resetContactDraft();
    }

    if (!Number.isFinite(parsedRent) || parsedRent < 0) {
      setError("Monthly rent must be 0 or greater.");
      return;
    }
    if (!Number.isFinite(parsedReading) || parsedReading < 0) {
      setError("Sub-meter reading must be 0 or greater.");
      return;
    }

    const normalizedEndDate = hasLeaseEndDate ? endDate.trim() : "";
    if (hasLeaseEndDate && !normalizedEndDate) {
      setError(
        "Select a Lease End Date or turn off the Fixed Lease End Date toggle."
      );
      return;
    }
    if (startDate && normalizedEndDate && normalizedEndDate < startDate) {
      setError("Lease End Date cannot be earlier than Lease Start Date.");
      return;
    }

    const payload: SpaceInput = {
      type,
      shop: shop.trim(),
      businessName: businessName.trim(),
      name: name.trim(),
      phone: serializeSpacePhones(finalContacts),
      whatsappContacts: finalContacts.map((c) => ({
        name: c.name,
        phone: c.display,
      })),
      recurringDeductions,
      monthlyRent: parsedRent,
      startDate,
      endDate: normalizedEndDate,
      lastReading: parsedReading,
      status,
    };

    if (space) {
      const changes = describeSpaceChanges(
        space,
        initialContacts,
        payload,
        finalContacts
      );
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

  async function handleConfirmDeleteSpace() {
    if (!space || !onDelete) return;
    setError(null);
    setDeletingSpace(true);
    try {
      await onDelete(space.id);
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete space."
      );
      setConfirmingDeleteSpace(false);
    } finally {
      setDeletingSpace(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!saving && !deletingSpace) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
        <DialogHeader className="border-b border-border/60 pb-3">
          <div className="flex items-start gap-3 pr-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-1.5">
                <span>
                  {pendingSave
                    ? `Confirm Changes to Space #${space?.shop}`
                    : space
                      ? `Edit Space ${space.shop}`
                      : "Add New Space"}
                </span>
                <InfoHint text="Configure tenant rent, unit type, lease dates, WhatsApp contacts, and starting meter reading." />
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                {pendingSave
                  ? "Review the changes below before updating this existing space."
                  : "Only Active spaces are included when generating monthly utility bills."}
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
                  <span>You are updating existing tenant &amp; billing data:</span>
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
                Confirm &amp; Update Space
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 gap-3">
            <div className="flex-1 min-h-0 overflow-y-auto space-y-3.5 pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Unit Type</Label>
                <Select
                  value={type}
                  onValueChange={(v) => {
                    if (v) setType(v as SpaceType);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue>{type}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Office">Office</SelectItem>
                    <SelectItem value="Showroom">Showroom</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="space-shop">Space / Shop No.</Label>
                <Input
                  id="space-shop"
                  required
                  placeholder="e.g., 1, A-101"
                  value={shop}
                  onChange={(e) => setShop(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="space-business">Business Name</Label>
                <Input
                  id="space-business"
                  required
                  placeholder="e.g., Apex Traders"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="space-contact">Tenant / Owner Name</Label>
                <Input
                  id="space-contact"
                  required
                  placeholder="e.g., Rajesh Verma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2.5 rounded-xl border border-border/70 bg-muted/20 p-3">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="space-phone" className="inline-flex items-center gap-1">
                  <span>WhatsApp Contacts (Optional)</span>
                  <InfoHint text="Map up to 6 contact persons and valid mobile numbers (10-digit Indian mobiles starting with 6–9 default to +91)." />
                </Label>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {contacts.length}/{MAX_WHATSAPP_PHONES_PER_SPACE}
                </span>
              </div>

              {contacts.length > 0 && (
                <div className="space-y-1.5">
                  {contacts.map((entry, idx) => {
                    const isEditing = editingContactDigits === entry.digits;
                    const isDeleteTarget =
                      confirmDeleteContact?.digits === entry.digits;
                    return (
                      <div
                        key={entry.digits}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                          isEditing
                            ? "border-primary/60 bg-primary/8"
                            : isDeleteTarget
                              ? "border-destructive/50 bg-destructive/8"
                              : "border-tone-collected-accent/30 bg-card"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <UserRound className="h-3.5 w-3.5 text-tone-collected shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-semibold text-foreground truncate max-w-36">
                                {entry.name}
                              </span>
                              {idx === 0 && (
                                <span className="rounded bg-tone-collected-accent/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-tone-collected">
                                  Primary
                                </span>
                              )}
                              {isEditing && (
                                <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-primary">
                                  Editing
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-muted-foreground">
                              {entry.display}
                            </div>
                          </div>
                        </div>

                        <div className="inline-flex items-center gap-1 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title={`Edit ${entry.name}`}
                            aria-label={`Edit ${entry.name} (${entry.display})`}
                            onClick={() => startEditContact(entry)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                            title={`Delete ${entry.name}`}
                            aria-label={`Delete ${entry.name} (${entry.display})`}
                            onClick={() => {
                              setPendingContactEdit(null);
                              setConfirmDeleteContact(entry);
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

              {confirmDeleteContact && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-destructive font-medium">
                    Remove <strong>{confirmDeleteContact.name}</strong> (
                    {confirmDeleteContact.display})?
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setConfirmDeleteContact(null)}
                    >
                      Keep
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      className="h-7 px-2.5 text-xs"
                      onClick={confirmRemoveContact}
                    >
                      Confirm Remove
                    </Button>
                  </div>
                </div>
              )}

              {pendingContactEdit && (
                <div className="rounded-lg border border-primary/40 bg-primary/10 p-2.5 space-y-2 text-xs">
                  <div className="font-medium text-foreground">
                    Confirm contact update:{" "}
                    <span className="text-muted-foreground">
                      {pendingContactEdit.oldName} ({pendingContactEdit.oldDisplay})
                    </span>{" "}
                    →{" "}
                    <strong>
                      {pendingContactEdit.next.name} ({pendingContactEdit.next.display})
                    </strong>
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setPendingContactEdit(null)}
                    >
                      Keep Editing
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={confirmContactEdit}
                    >
                      <Check className="mr-1 h-3 w-3" />
                      Confirm Update
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
                <Input
                  id="space-contact-person"
                  type="text"
                  maxLength={80}
                  disabled={
                    !editingContactDigits &&
                    contacts.length >= MAX_WHATSAPP_PHONES_PER_SPACE
                  }
                  placeholder={
                    editingContactDigits
                      ? "Update contact name"
                      : contacts.length === 0
                        ? "Contact name (default: tenant)"
                        : "Person name (e.g., Partner)"
                  }
                  value={contactNameDraft}
                  onChange={(e) => {
                    setContactNameDraft(e.target.value);
                    if (phoneHint) setPhoneHint(null);
                  }}
                  onKeyDown={handleDraftKeyDown}
                />
                <Input
                  id="space-phone"
                  type="tel"
                  maxLength={24}
                  disabled={
                    !editingContactDigits &&
                    contacts.length >= MAX_WHATSAPP_PHONES_PER_SPACE
                  }
                  placeholder="Mobile no. (e.g., 98765 43210)"
                  value={phoneDraft}
                  onChange={(e) => {
                    setPhoneDraft(e.target.value);
                    if (phoneHint) setPhoneHint(null);
                  }}
                  onKeyDown={handleDraftKeyDown}
                />
                <div className="inline-flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0 h-9"
                    disabled={
                      !phoneDraft.trim() ||
                      (!editingContactDigits &&
                        contacts.length >= MAX_WHATSAPP_PHONES_PER_SPACE)
                    }
                    onClick={commitContactDraft}
                  >
                    {editingContactDigits ? (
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
                  {editingContactDigits && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 shrink-0"
                      title="Cancel contact edit"
                      aria-label="Cancel contact edit"
                      onClick={resetContactDraft}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </div>

              {phoneHint && (
                <p className="text-[11px] font-medium text-destructive">{phoneHint}</p>
              )}
            </div>

            <SpaceDeductionsSection
              rules={recurringDeductions}
              onChange={setRecurringDeductions}
              propertyPresets={propertyPresets}
              onPendingInteractionChange={setDeductionBlockedReason}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="space-rent">Monthly Rent (₹)</Label>
                <Input
                  id="space-rent"
                  type="number"
                  min={0}
                  step="1"
                  required
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="space-reading" className="inline-flex items-center gap-1">
                  <span>Last Meter (kWh)</span>
                  <InfoHint text="Current meter value used as starting reading for the next monthly bill." />
                </Label>
                <Input
                  id="space-reading"
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={lastReading}
                  onChange={(e) => setLastReading(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label className="inline-flex items-center gap-1">
                  <span>Status</span>
                  <InfoHint text="Active units receive monthly bills. Vacant or Deleted units are skipped." />
                </Label>
                <Select
                  value={status}
                  onValueChange={(v) => {
                    if (v) setStatus(v as SpaceStatus);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue>{status}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Vacant">Vacant</SelectItem>
                    <SelectItem value="Deleted">Deleted</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-muted/20 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div className="space-y-1.5">
                <Label htmlFor="space-start">Lease Start Date</Label>
                <Input
                  id="space-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor={hasLeaseEndDate ? "space-end" : undefined}
                    className="inline-flex items-center gap-1"
                  >
                    <span>Fixed Lease End Date</span>
                    <InfoHint text="Turn ON only when this lease has a fixed expiry date and you want renewal alerts." />
                  </Label>
                  <PillSwitch
                    checked={hasLeaseEndDate}
                    onCheckedChange={(checked) => {
                      setHasLeaseEndDate(checked);
                      setError(null);
                    }}
                    ariaLabel="Toggle fixed lease end date"
                    title={
                      hasLeaseEndDate
                        ? "Disable fixed lease end date"
                        : "Enable fixed lease end date"
                    }
                  />
                </div>

                {hasLeaseEndDate ? (
                  <Input
                    id="space-end"
                    type="date"
                    min={startDate || undefined}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                ) : (
                  <div className="flex h-9 items-center rounded-md border border-dashed border-border/75 bg-background/60 px-3 text-xs text-muted-foreground">
                    Open-ended / Ongoing (no expiry alerts)
                  </div>
                )}
              </div>
            </div>

            {space && onDelete && space.status !== "Deleted" && (
              <div className="rounded-xl border border-tone-danger-accent/25 bg-tone-danger-accent/5 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-tone-danger">
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Space #{space.shop}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Marks unit as Deleted (excluded from future bills; past ledger stays intact).
                    </p>
                  </div>
                  {!confirmingDeleteSpace ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={saving || deletingSpace}
                      onClick={() => setConfirmingDeleteSpace(true)}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5 text-destructive" />
                      Delete
                    </Button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={deletingSpace}
                        onClick={() => setConfirmingDeleteSpace(false)}
                      >
                        Keep
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={deletingSpace}
                        onClick={() => void handleConfirmDeleteSpace()}
                      >
                        {deletingSpace && (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        )}
                        Confirm Delete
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
                disabled={saving || deletingSpace}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving || deletingSpace}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {space ? "Save Space" : "Add Space"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
