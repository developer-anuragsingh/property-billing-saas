"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InfoHint } from "@/components/ui/tooltip";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AccessRequest, AccessStatus } from "@/types/billing";

interface AdminApprovalsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requests: AccessRequest[];
  adminUid: string;
  onReview: (targetUid: string, status: AccessStatus) => Promise<void>;
  onDelete: (targetUid: string) => Promise<void>;
}

function statusBadgeVariant(
  status: AccessStatus
): "default" | "secondary" | "destructive" {
  switch (status) {
    case "approved":
      return "default";
    case "pending":
      return "secondary";
    case "rejected":
      return "destructive";
  }
}

function formatProvider(providerId: string): string {
  if (providerId === "google.com") return "Google";
  if (providerId === "password") return "Email";
  return providerId || "Auth";
}

function formatTimestamp(ms?: number): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function AdminApprovalsDialog({
  open,
  onOpenChange,
  requests,
  onReview,
  onDelete,
}: AdminApprovalsDialogProps) {
  const [filter, setFilter] = useState<"all" | AccessStatus>("all");
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AccessRequest | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of requests) {
      if (r.status === "pending") pending++;
      else if (r.status === "approved") approved++;
      else if (r.status === "rejected") rejected++;
    }
    return { total: requests.length, pending, approved, rejected };
  }, [requests]);

  const filteredRequests = useMemo(
    () =>
      filter === "all"
        ? requests
        : requests.filter((r) => r.status === filter),
    [requests, filter]
  );

  async function handleStatusChange(targetUid: string, nextStatus: AccessStatus) {
    setError(null);
    setBusyUid(targetUid);
    try {
      await onReview(targetUid, nextStatus);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update user access."
      );
    } finally {
      setBusyUid(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setError(null);
    setBusyUid(deleteTarget.uid);
    try {
      await onDelete(deleteTarget.uid);
      setDeleteTarget(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete access request."
      );
    } finally {
      setBusyUid(null);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-4xl max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden">
          <DialogHeader className="border-b border-border/60 pb-3">
            <div className="flex items-start gap-3 pr-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="flex items-center gap-1.5">
                  <span>User Access Approvals</span>
                  <InfoHint text="Approve or reject users who sign in before they can access landlord billing data." />
                </DialogTitle>
                <DialogDescription className="mt-0.5">
                  Approve or revoke login access for demo and guest accounts. Enforced
                  directly by Firestore security rules.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={filter}
              onValueChange={(v) => setFilter(v as "all" | AccessStatus)}
            >
              <TabsList>
                <TabsTrigger value="all">All ({counts.total})</TabsTrigger>
                <TabsTrigger value="pending">
                  Pending ({counts.pending})
                </TabsTrigger>
                <TabsTrigger value="approved">
                  Approved ({counts.approved})
                </TabsTrigger>
                <TabsTrigger value="rejected">
                  Rejected ({counts.rejected})
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              <span>Real-time Firestore sync active</span>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          )}

          {filteredRequests.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
              No {filter === "all" ? "" : `${filter} `}access requests yet.
            </div>
          ) : (
            <div className="rounded-lg border overflow-auto min-h-0 flex-1">
              {/* Mobile Cards (< md) */}
              <div className="md:hidden divide-y divide-border">
                {filteredRequests.map((req) => {
                  const isBusy = busyUid === req.uid;
                  return (
                    <div key={req.uid} className="p-3.5 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">
                            {req.displayName || "Unnamed User"}
                          </div>
                          <div className="text-muted-foreground break-all">
                            {req.email || req.uid}
                          </div>
                        </div>
                        <Badge
                          variant={statusBadgeVariant(req.status)}
                          className="capitalize shrink-0"
                        >
                          {req.status}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        <Badge variant="outline">
                          {formatProvider(req.providerId)}
                        </Badge>
                        <span>{formatTimestamp(req.requestedAt)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {req.status !== "approved" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            className="h-8 px-2.5 text-xs flex-1"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusChange(req.uid, "approved")
                            }
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <>
                                <Check className="mr-1 h-3.5 w-3.5" />
                                Approve
                              </>
                            )}
                          </Button>
                        )}
                        {req.status !== "rejected" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 px-2.5 text-xs text-destructive hover:text-destructive flex-1"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusChange(req.uid, "rejected")
                            }
                          >
                            <X className="mr-1 h-3.5 w-3.5" />
                            {req.status === "approved" ? "Revoke" : "Reject"}
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Delete access request for ${req.email || req.uid}`}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive shrink-0"
                          title="Delete access request"
                          disabled={isBusy}
                          onClick={() => setDeleteTarget(req)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= md) */}
              <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Provider</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRequests.map((req) => {
                    const isBusy = busyUid === req.uid;
                    return (
                      <TableRow key={req.uid}>
                        <TableCell>
                          <div className="font-medium">
                            {req.displayName || "Unnamed User"}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {req.email || req.uid}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {formatProvider(req.providerId)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatTimestamp(req.requestedAt)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={statusBadgeVariant(req.status)}
                            className="capitalize"
                          >
                            {req.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            {req.status !== "approved" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="default"
                                className="h-7 px-2 text-xs"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleStatusChange(req.uid, "approved")
                                }
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <>
                                    <Check className="mr-1 h-3.5 w-3.5" />
                                    Approve
                                  </>
                                )}
                              </Button>
                            )}
                            {req.status !== "rejected" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                                disabled={isBusy}
                                onClick={() =>
                                  void handleStatusChange(req.uid, "rejected")
                                }
                              >
                                <X className="mr-1 h-3.5 w-3.5" />
                                {req.status === "approved" ? "Revoke" : "Reject"}
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete access request for ${req.email || req.uid}`}
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              title="Delete access request"
                              disabled={isBusy}
                              onClick={() => setDeleteTarget(req)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(isOpen) => {
          if (!isOpen && busyUid === null) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="border-b border-border/60 pb-3">
            <div className="flex items-start gap-3 pr-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-destructive">
                  Delete Access Request?
                </DialogTitle>
                <DialogDescription className="mt-0.5">
                  {deleteTarget ? (
                    <>
                      This will remove the approval record for{" "}
                      <strong>{deleteTarget.email || deleteTarget.uid}</strong>. If
                      they sign in again, a new pending request will be created.
                    </>
                  ) : null}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busyUid !== null}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busyUid !== null}
              onClick={() => void confirmDelete()}
            >
              {busyUid !== null && (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              )}
              Delete Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
