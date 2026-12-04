"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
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
import type { Space, SpaceInput, SpaceStatus } from "@/types/billing";

interface SpacesDirectoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  propertyName: string;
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
        <DialogContent className="sm:max-w-4xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <div>
                <DialogTitle>Spaces &amp; Tenants Directory — {propertyName}</DialogTitle>
                <DialogDescription>
                  Manage commercial units, monthly rent, lease dates, and latest sub-meter readings.
                </DialogDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowDeleted((v) => !v)}
                >
                  {showDeleted ? "Hide Deleted" : "Show Deleted"}
                </Button>
                <Button type="button" size="sm" onClick={openAddModal}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Space
                </Button>
              </div>
            </div>
          </DialogHeader>

          <div className="overflow-auto flex-1 border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Space</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Business &amp; Tenant</TableHead>
                  <TableHead className="text-right">Monthly Rent</TableHead>
                  <TableHead className="text-right">Last Reading</TableHead>
                  <TableHead>Lease</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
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
                      <TableCell className="font-medium">{space.shop}</TableCell>
                      <TableCell>{space.type}</TableCell>
                      <TableCell>
                        <div className="font-medium">{space.businessName}</div>
                        <div className="text-xs text-muted-foreground">
                          {space.name}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {maskINR(space.monthlyRent)}
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        {space.lastReading} kWh
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {space.startDate || space.endDate
                          ? `${space.startDate || "—"} → ${space.endDate || "—"}`
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant(space.status)}>
                          {space.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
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
        </DialogContent>
      </Dialog>

      {modalOpen && (
        <SpaceModal
          key={editingSpace?.id ?? "new-space"}
          open={modalOpen}
          onOpenChange={setModalOpen}
          space={editingSpace}
          onSave={handleSaveSpace}
        />
      )}

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
              Delete Space #{deleteTarget?.shop}?
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to mark{" "}
              <strong>{deleteTarget?.businessName}</strong> ({deleteTarget?.name})
              as <strong>Deleted</strong>? It will be excluded from future
              monthly billing, while past invoices remain intact. You can
              restore it anytime via <strong>Show Deleted</strong>.
            </DialogDescription>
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
              onClick={confirmDeleteSpace}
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
