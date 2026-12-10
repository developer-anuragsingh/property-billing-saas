"use client";

import { useState } from "react";
import { Building2, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SpaceModal } from "@/components/spaces/space-modal";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import { formatINR } from "@/lib/billing-math";
import { formatSpacePhonesSummary } from "@/lib/export-utils";
import type {
  DeductionPreset,
  Space,
  SpaceInput,
  SpaceStatus,
} from "@/types/billing";

interface SpacesDirectoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyName: string;
  propertyPresets?: DeductionPreset[];
  spaces: Space[];
  onCreateSpace: (input: SpaceInput) => Promise<void>;
  onUpdateSpace: (spaceId: string, input: Partial<SpaceInput>) => Promise<void>;
}

function statusBadgeVariant(status: SpaceStatus): "default" | "secondary" | "outline" {
  switch (status) {
    case "Active":
      return "default";
    case "Vacant":
      return "secondary";
    case "Deleted":
      return "outline";
  }
}

export function SpacesDirectoryDialog({
  open,
  onOpenChange,
  propertyName,
  propertyPresets,
  spaces,
  onCreateSpace,
  onUpdateSpace,
}: SpacesDirectoryDialogProps) {
  const { maskINR } = usePrivacy();
  const [showDeleted, setShowDeleted] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSpace, setEditingSpace] = useState<Space | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Space | null>(null);
  const [deleting, setDeleting] = useState(false);

  const visibleSpaces = showDeleted
    ? spaces
    : spaces.filter((s) => s.status !== "Deleted");

  function openAddModal() {
    setEditingSpace(null);
    setModalOpen(true);
  }

  function openEditModal(space: Space) {
    setEditingSpace(space);
    setModalOpen(true);
  }

  async function handleSaveSpace(input: SpaceInput) {
    if (editingSpace) {
      await onUpdateSpace(editingSpace.id, input);
    } else {
      await onCreateSpace(input);
    }
  }

  async function confirmDeleteSpace() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onUpdateSpace(deleteTarget.id, { status: "Deleted" });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-5xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
          <DialogHeader className="border-b border-[var(--cb-line)] pb-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3 pr-10">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="flex items-center gap-1.5">
                    <span>Spaces &amp; Tenants Directory — {propertyName}</span>
                    <InfoHint text="Manage all shops, offices, monthly rents, and starting sub-meter readings." />
                  </DialogTitle>
                  <DialogDescription className="mt-0.5">
                    Manage commercial units, monthly rent, lease dates, and latest sub-meter readings.
                  </DialogDescription>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <HoverTip text="Show or hide units previously marked as Deleted">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowDeleted((v) => !v)}
                  >
                    {showDeleted ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {showDeleted ? "Hide Deleted" : "Show Deleted"}
                  </Button>
                </HoverTip>
                <HoverTip text="Add a new shop or office unit to this property">
                  <Button type="button" size="sm" onClick={openAddModal}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Space
                  </Button>
                </HoverTip>
              </div>
            </div>
          </DialogHeader>

          <div className="overflow-auto min-h-0 flex-1 rounded-[18px] border border-[var(--cb-line)] bg-[var(--cb-surface-2)]">
            {/* Mobile Stacked Directory (< md) */}
            <div className="md:hidden divide-y divide-border">
              {visibleSpaces.length === 0 ? (
                <div className="text-center text-muted-foreground py-8 px-4 text-sm">
                  No spaces found. Click &ldquo;Add Space&rdquo; to register your first unit.
                </div>
              ) : (
                visibleSpaces.map((space) => (
                  <div key={space.id} className="p-3.5 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">
                          #{space.shop} • {space.businessName}
                        </div>
                        <div className="text-muted-foreground truncate">
                          {space.type} • {space.name}
                        </div>
                      </div>
                      <Badge variant={statusBadgeVariant(space.status)} className="shrink-0">
                        {space.status}
                      </Badge>
                    </div>
                    {(space.phone ||
                      (space.whatsappContacts && space.whatsappContacts.length > 0)) && (
                      <div className="text-[11px] text-muted-foreground break-words">
                        WhatsApp:{" "}
                        {formatSpacePhonesSummary(space.phone, space.whatsappContacts)}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/60 bg-background/70 p-2 tabular-nums">
                      <div>
                        <span className="text-[10px] text-muted-foreground block">
                          Monthly Rent
                        </span>
                        <span className="font-mono font-semibold">
                          {maskINR(space.monthlyRent)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">
                          Last Reading
                        </span>
                        <span className="font-mono font-semibold">
                          {space.lastReading} kWh
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-muted-foreground">
                        {space.startDate && space.endDate
                          ? `${space.startDate} → ${space.endDate}`
                          : space.startDate
                            ? `From ${space.startDate} • Ongoing`
                            : space.endDate
                              ? `Until ${space.endDate}`
                              : "Ongoing"}
                      </span>
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Edit space #${space.shop}`}
                          onClick={() => openEditModal(space)}
                        >
                          <Pencil className="mr-1 h-3.5 w-3.5" />
                          Edit
                        </Button>
                        {space.status !== "Deleted" && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete space #${space.shop}`}
                            title="Mark Deleted"
                            onClick={() => setDeleteTarget(space)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Space</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Business &amp; Tenant</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Monthly Rent</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Last Reading</TableHead>
                  <TableHead className="whitespace-nowrap">Lease</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleSpaces.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center text-muted-foreground py-8"
                    >
                      No spaces found. Click &ldquo;Add Space&rdquo; to register your first unit.
                    </TableCell>
                  </TableRow>
                ) : (
                  visibleSpaces.map((space) => (
                    <TableRow key={space.id}>
                      <TableCell className="font-medium whitespace-nowrap">
                        {space.shop}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{space.type}</TableCell>
                      <TableCell className="max-w-[260px] whitespace-normal align-top">
                        <div className="font-medium leading-snug break-words">
                          {space.businessName}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5 break-words">
                          {space.name}
                        </div>
                        {(space.phone ||
                          (space.whatsappContacts &&
                            space.whatsappContacts.length > 0)) && (
                          <div className="text-[11px] text-muted-foreground/90 mt-0.5 leading-snug break-words">
                            {formatSpacePhonesSummary(
                              space.phone,
                              space.whatsappContacts
                            )}
                          </div>
                        )}
                        {(space.recurringDeductions ?? []).some((d) => d.active) && (
                          <div className="text-[11px] text-tone-collected font-medium mt-0.5">
                            Recurring deduction:{" "}
                            {formatINR(
                              (space.recurringDeductions ?? [])
                                .filter((d) => d.active)
                                .reduce((sum, d) => sum + d.amount, 0)
                            )}
                            /mo
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-mono whitespace-nowrap">
                        {maskINR(space.monthlyRent)}
                      </TableCell>
                      <TableCell className="text-right font-mono whitespace-nowrap">
                        {space.lastReading} kWh
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {space.startDate && space.endDate
                          ? `${space.startDate} → ${space.endDate}`
                          : space.startDate
                            ? `From ${space.startDate} • Ongoing`
                            : space.endDate
                              ? `Until ${space.endDate}`
                              : "Ongoing"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant={statusBadgeVariant(space.status)}>
                          {space.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit space #${space.shop}`}
                            title="Edit space"
                            onClick={() => openEditModal(space)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {space.status !== "Deleted" && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete space #${space.shop}`}
                              title="Mark Deleted"
                              onClick={() => setDeleteTarget(space)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {modalOpen && (
        <SpaceModal
          key={editingSpace?.id ?? "new-space"}
          open={modalOpen}
          onOpenChange={setModalOpen}
          space={editingSpace}
          propertyPresets={propertyPresets}
          onSave={handleSaveSpace}
          onDelete={
            editingSpace
              ? async (spaceId) => {
                  await onUpdateSpace(spaceId, { status: "Deleted" });
                }
              : undefined
          }
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next && !deleting) setDeleteTarget(null);
        }}
        tone="down"
        icon={<Trash2 className="size-6" aria-hidden="true" />}
        title={`Delete Space #${deleteTarget?.shop ?? ""}?`}
        description={
          <>
            Marks <strong>{deleteTarget?.businessName}</strong> ({deleteTarget?.name}) as{" "}
            <strong>Deleted</strong> and excludes it from future billing while keeping past invoices intact.
          </>
        }
        cancelLabel="Keep Space"
        confirmLabel="Yes, Delete"
        loading={deleting}
        onConfirm={confirmDeleteSpace}
      />
    </>
  );
}
