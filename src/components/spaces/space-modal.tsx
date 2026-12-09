"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Loader2, Plus, Store, X } from "lucide-react";
import { InfoHint } from "@/components/ui/tooltip";
import {
  MAX_WHATSAPP_PHONES_PER_SPACE,
  parseWhatsAppPhones,
  serializeSpacePhones,
  type ParsedWhatsAppPhone,
} from "@/lib/export-utils";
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
import type { Space, SpaceInput, SpaceStatus, SpaceType } from "@/types/billing";

interface SpaceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  space?: Space | null;
  onSave: (input: SpaceInput) => Promise<void>;
}

export function SpaceModal({
  open,
  onOpenChange,
  space,
  onSave,
}: SpaceModalProps) {
  const [type, setType] = useState<SpaceType>(space?.type ?? "Office");
  const [shop, setShop] = useState(space?.shop ?? "");
  const [businessName, setBusinessName] = useState(space?.businessName ?? "");
  const [name, setName] = useState(space?.name ?? "");
  const [phones, setPhones] = useState<ParsedWhatsAppPhone[]>(() =>
    parseWhatsAppPhones(space?.phone)
  );
  const [phoneDraft, setPhoneDraft] = useState("");
  const [phoneHint, setPhoneHint] = useState<string | null>(null);
  const [monthlyRent, setMonthlyRent] = useState(
    space ? String(space.monthlyRent) : ""
  );
  const [startDate, setStartDate] = useState(space?.startDate ?? "");
  const [endDate, setEndDate] = useState(space?.endDate ?? "");
  const [lastReading, setLastReading] = useState(
    space ? String(space.lastReading) : "0"
  );
  const [status, setStatus] = useState<SpaceStatus>(space?.status ?? "Active");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function commitPhoneDraft(rawText: string): ParsedWhatsAppPhone[] | null {
    const trimmed = rawText.trim();
    if (!trimmed) {
      setPhoneHint(null);
      return phones;
    }

    const parsedDraft = parseWhatsAppPhones(trimmed);
    if (parsedDraft.length === 0) {
      setPhoneHint("Enter a valid 10-digit Indian or international number.");
      return null;
    }

    const seen = new Set(phones.map((p) => p.digits));
    const merged = [...phones];
    for (const item of parsedDraft) {
      if (!seen.has(item.digits)) {
        if (merged.length >= MAX_WHATSAPP_PHONES_PER_SPACE) {
          setPhoneHint(
            `You can add up to ${MAX_WHATSAPP_PHONES_PER_SPACE} WhatsApp numbers per unit.`
          );
          return null;
        }
        seen.add(item.digits);
        merged.push(item);
      }
    }

    setPhones(merged);
    setPhoneDraft("");
    setPhoneHint(null);
    return merged;
  }

  function handlePhoneKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      if (phoneDraft.trim()) {
        e.preventDefault();
        commitPhoneDraft(phoneDraft);
      }
    } else if (e.key === "Backspace" && !phoneDraft && phones.length > 0) {
      setPhones((prev) => prev.slice(0, -1));
      setPhoneHint(null);
    }
  }

  function handleRemovePhone(digits: string) {
    setPhones((prev) => prev.filter((p) => p.digits !== digits));
    setPhoneHint(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsedRent = Number(monthlyRent);
    const parsedReading = Number(lastReading);

    if (!shop.trim() || !businessName.trim() || !name.trim()) {
      setError("Space number, business name, and contact name are required.");
      return;
    }
    const finalPhones = commitPhoneDraft(phoneDraft);
    if (!finalPhones) {
      return;
    }
    if (!Number.isFinite(parsedRent) || parsedRent < 0) {
      setError("Monthly rent must be 0 or greater.");
      return;
    }
    if (!Number.isFinite(parsedReading) || parsedReading < 0) {
      setError("Sub-meter reading must be 0 or greater.");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSave({
        type,
        shop: shop.trim(),
        businessName: businessName.trim(),
        name: name.trim(),
        phone: serializeSpacePhones(finalPhones),
        monthlyRent: parsedRent,
        startDate,
        endDate,
        lastReading: parsedReading,
        status,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save space.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="border-b border-border/60 pb-3">
          <div className="flex items-start gap-3 pr-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-1.5">
                <span>{space ? `Edit Space ${space.shop}` : "Add New Space"}</span>
                <InfoHint text="Configure tenant rent, unit type, lease dates, and starting meter reading." />
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                Only Active spaces are included when generating monthly utility bills.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="space-phone" className="inline-flex items-center gap-1">
                <span>WhatsApp Numbers (Optional)</span>
                <InfoHint text="Add one or more tenant, partner, or accountant numbers for 1-click WhatsApp reminders (10 digits defaults to +91)." />
              </Label>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {phones.length}/{MAX_WHATSAPP_PHONES_PER_SPACE}
              </span>
            </div>

            {phones.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {phones.map((entry, idx) => (
                  <span
                    key={entry.digits}
                    className="inline-flex items-center gap-1.5 rounded-full border border-tone-collected-accent/35 bg-tone-collected-accent/10 px-2.5 py-1 text-xs font-medium text-foreground"
                  >
                    <span className="font-mono text-[11px]">{entry.display}</span>
                    {idx === 0 && (
                      <span className="rounded bg-tone-collected-accent/20 px-1 py-0.2 text-[9px] font-semibold uppercase tracking-wide text-tone-collected">
                        Primary
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemovePhone(entry.digits)}
                      aria-label={`Remove ${entry.display}`}
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <Input
                id="space-phone"
                type="tel"
                maxLength={120}
                disabled={phones.length >= MAX_WHATSAPP_PHONES_PER_SPACE}
                placeholder={
                  phones.length === 0
                    ? "e.g., 98765 43210 (press Enter to add more)"
                    : "Add another number (partner / accountant)…"
                }
                value={phoneDraft}
                onChange={(e) => {
                  setPhoneDraft(e.target.value);
                  if (phoneHint) setPhoneHint(null);
                }}
                onKeyDown={handlePhoneKeyDown}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 h-9"
                disabled={
                  !phoneDraft.trim() ||
                  phones.length >= MAX_WHATSAPP_PHONES_PER_SPACE
                }
                onClick={() => commitPhoneDraft(phoneDraft)}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add
              </Button>
            </div>

            {phoneHint && (
              <p className="text-[11px] text-destructive">{phoneHint}</p>
            )}
          </div>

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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="space-start">Lease Start Date</Label>
              <Input
                id="space-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="space-end">Lease End Date</Label>
              <Input
                id="space-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {space ? "Save Space" : "Add Space"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
