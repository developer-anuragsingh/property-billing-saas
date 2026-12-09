"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Store } from "lucide-react";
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
  const [phone, setPhone] = useState(space?.phone ?? "");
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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsedRent = Number(monthlyRent);
    const parsedReading = Number(lastReading);

    if (!shop.trim() || !businessName.trim() || !name.trim()) {
      setError("Space number, business name, and contact name are required.");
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
        phone: phone.trim(),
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

          <div className="space-y-1.5">
            <Label htmlFor="space-phone" className="inline-flex items-center gap-1">
              <span>WhatsApp / Phone (Optional)</span>
              <InfoHint text="Used for 1-click WhatsApp bill reminders (10 digits defaults to +91)." />
            </Label>
            <Input
              id="space-phone"
              type="tel"
              maxLength={24}
              placeholder="e.g., +91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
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
