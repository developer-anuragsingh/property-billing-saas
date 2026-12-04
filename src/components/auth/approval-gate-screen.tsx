"use client";

import { useState } from "react";
import type { User } from "firebase/auth";
import {
  Building2,
  Clock,
  LogOut,
  Moon,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ensureUserAccessRequest } from "@/lib/access-service";
import type { UserAccessState } from "@/types/billing";

interface ApprovalGateScreenProps {
  user: User;
  access: UserAccessState;
  onSignOut: () => Promise<void>;
}

export function ApprovalGateScreen({
  user,
  access,
  onSignOut,
}: ApprovalGateScreenProps) {
  const { resolvedColorScheme, toggleColorScheme } = useTheme();
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isRejected = access.status === "rejected";

  async function handleCheckStatus() {
    setChecking(true);
    setFeedback(null);
    try {
      await ensureUserAccessRequest(user);
      setFeedback(
        isRejected
          ? "Access request is still declined. Contact the administrator if needed."
          : "Still awaiting admin approval. This page updates automatically once approved."
      );
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Could not check approval status."
      );
    } finally {
      setChecking(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-muted/30 p-4 relative">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="absolute top-4 right-4"
        title={resolvedColorScheme === "dark" ? "Light Mode" : "Dark Mode"}
        onClick={toggleColorScheme}
      >
        {resolvedColorScheme === "dark" ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4 text-primary" />
        )}
      </Button>

      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">PropBill SaaS</h1>
        </div>

        <Card className="shadow-md">
          <CardHeader className="text-center space-y-2">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              {isRejected ? (
                <ShieldAlert className="h-6 w-6 text-destructive" />
              ) : (
                <Clock className="h-6 w-6 text-tone-outstanding" />
              )}
            </div>
            <div className="space-y-1">
              <div className="flex justify-center">
                <Badge variant={isRejected ? "destructive" : "secondary"}>
                  {isRejected ? "Access Declined" : "Pending Admin Approval"}
                </Badge>
              </div>
              <CardTitle className="text-xl pt-1">
                {isRejected
                  ? "Access Request Declined"
                  : "Awaiting Administrator Approval"}
              </CardTitle>
              <CardDescription>
                {isRejected
                  ? "Your account does not currently have permission to access this workspace."
                  : "Your sign-in succeeded, and an approval request has been logged for the workspace administrator."}
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="rounded-lg border bg-muted/40 p-3 text-xs space-y-1">
              <div className="text-muted-foreground">Signed in as</div>
              <div className="font-semibold truncate">
                {user.displayName || "Authenticated User"}
              </div>
              <div className="text-muted-foreground truncate">{user.email}</div>
            </div>

            {access.request?.note && (
              <Alert>
                <AlertDescription className="text-xs">
                  <span className="font-semibold">Admin note:</span>{" "}
                  {access.request.note}
                </AlertDescription>
              </Alert>
            )}

            {access.error && (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">
                  {access.error}
                </AlertDescription>
              </Alert>
            )}

            {feedback && (
              <Alert>
                <AlertDescription className="text-xs">{feedback}</AlertDescription>
              </Alert>
            )}

            {!isRejected && (
              <div className="flex items-start gap-2 rounded-lg border border-border/70 bg-background/70 p-3 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-tone-collected shrink-0 mt-0.5" />
                <span>
                  Firestore security rules enforce access approval on the server. Once
                  approved by the admin, this screen opens the dashboard automatically.
                </span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={checking}
                onClick={handleCheckStatus}
              >
                <RefreshCw
                  className={`mr-1.5 h-4 w-4 ${checking ? "animate-spin" : ""}`}
                />
                Refresh Status
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => void onSignOut()}
              >
                <LogOut className="mr-1.5 h-4 w-4" />
                Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
