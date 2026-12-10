"use client";

import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { CheckCircle2, FileJson, Loader2, Upload, X } from "lucide-react";
import { InfoHint } from "@/components/ui/tooltip";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  isV20BackupFile,
  mapV20BackupToSaas,
  type V20BackupFile,
} from "@/lib/v20-migration";

interface ImportV20DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  landlordId: string;
  onImport: (
    propertyName: string,
    propertyAddress: string,
    backup: V20BackupFile
  ) => Promise<{
    propertyId: string;
    spacesCount: number;
    invoicesCount: number;
    skippedInvoices: number;
  }>;
}

export function ImportV20Dialog({
  open,
  onOpenChange,
  landlordId,
  onImport,
}: ImportV20DialogProps) {
  const [backup, setBackup] = useState<V20BackupFile | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [propertyName, setPropertyName] = useState("My Commercial Complex");
  const [propertyAddress, setPropertyAddress] = useState("");
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const preview = useMemo(() => {
    if (!backup) return null;
    return mapV20BackupToSaas(backup, landlordId, "preview");
  }, [backup, landlordId]);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    setParseError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (!isV20BackupFile(parsed)) {
        setBackup(null);
        setParseError(
          "Invalid backup file format. Expected JSON exported by scripts/export-v20-data.mjs."
        );
        return;
      }
      setBackup(parsed);
    } catch {
      setBackup(null);
      setParseError("Could not parse JSON file.");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!backup || !propertyName.trim()) return;
    setParseError(null);
    setImporting(true);
    try {
      await onImport(propertyName.trim(), propertyAddress.trim(), backup);
      onOpenChange(false);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : "Failed to import V20 backup."
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
        <DialogHeader className="border-b border-[var(--cb-line)] pb-3.5">
          <div className="flex items-start gap-3 pr-8">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-1.5">
                <span>Import V20 Backup Data</span>
                <InfoHint text="Restores units and past invoices from an older JSON backup file into a new property." />
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                Select your <code>v20-backup.json</code> file exported from the older V20 app. It creates a new property with all spaces and historical invoices under your account.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 gap-3">
          <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
          <div className="space-y-1.5">
            <Label htmlFor="v20-file">V20 Backup JSON File</Label>
            <div className="flex items-center gap-2">
              <Input
                id="v20-file"
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
              />
            </div>
            {fileName && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <FileJson className="h-3.5 w-3.5" />
                Selected: {fileName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="import-prop-name">Property Name</Label>
              <Input
                id="import-prop-name"
                required
                value={propertyName}
                onChange={(e) => setPropertyName(e.target.value)}
                placeholder="e.g., Sunrise Commercial Complex"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="import-prop-address">Address (Optional)</Label>
              <Input
                id="import-prop-address"
                value={propertyAddress}
                onChange={(e) => setPropertyAddress(e.target.value)}
                placeholder="City / Sector"
              />
            </div>
          </div>

          {preview && (
            <div className="rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)] p-4 space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-sm text-tone-collected">
                <CheckCircle2 className="h-4 w-4" />
                <span>Ready to Import</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">
                  {preview.spaces.length} Space{preview.spaces.length === 1 ? "" : "s"}
                </Badge>
                <Badge variant="secondary">
                  {preview.invoices.length} Invoice{preview.invoices.length === 1 ? "" : "s"}
                </Badge>
                <Badge variant="outline">
                  {preview.months.length} Month{preview.months.length === 1 ? "" : "s"}
                </Badge>
                {preview.skippedInvoices > 0 && (
                  <Badge variant="destructive">
                    {preview.skippedInvoices} skipped (missing month)
                  </Badge>
                )}
              </div>
              {preview.months.length > 0 && (
                <p className="text-muted-foreground">
                  Months: {preview.months.slice(0, 6).join(", ")}
                  {preview.months.length > 6
                    ? ` (+${preview.months.length - 6} more)`
                    : ""}
                </p>
              )}
            </div>
          )}

          {parseError && (
            <Alert variant="destructive">
              <AlertDescription>{parseError}</AlertDescription>
            </Alert>
          )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={importing}
              onClick={() => onOpenChange(false)}
            >
              <X className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Cancel
            </Button>
            <Button type="submit" disabled={!backup || importing}>
              {importing ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-1.5 h-4 w-4" />
              )}
              Import into My Account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
