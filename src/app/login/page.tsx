"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { m } from "motion/react";
import { Building2, FlaskConical, Loader2, Moon, ShieldCheck, Sun } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { SILK_EASE } from "@/components/motion/motion-provider";
import { useTheme } from "@/components/theme/theme-provider";
import { isAppCheckConfigured } from "@/lib/firebase";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: string }).code)
      : "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/weak-password":
      return "Password should be at least 6 characters.";
    case "auth/popup-closed-by-user":
      return "Google sign-in popup was closed before completion.";
    default:
      return err instanceof Error ? err.message : "Authentication failed.";
  }
}

export default function LoginPage() {
  const { user, loading, configured, signInWithEmail, signUpWithEmail, signInWithGoogle } =
    useAuth();
  const appCheckEnabled = isAppCheckConfigured();
  const { resolvedColorScheme, toggleColorScheme } = useTheme();
  const router = useRouter();

  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [user, loading, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (tab === "signin") {
        await signInWithEmail(email.trim(), password);
      } else {
        await signUpWithEmail(email.trim(), password, name);
      }
      router.replace("/dashboard");
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      router.replace("/dashboard");
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-muted/30">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-muted/30 p-4 relative">
      <div
        aria-hidden="true"
        className="lp-grid pointer-events-none fixed inset-0 opacity-40"
      />

      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={
          resolvedColorScheme === "dark"
            ? "Switch to Light Mode"
            : "Switch to Dark Mode"
        }
        className="absolute top-4 right-4 z-10"
        title={resolvedColorScheme === "dark" ? "Light Mode" : "Dark Mode"}
        onClick={toggleColorScheme}
      >
        {resolvedColorScheme === "dark" ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4 text-primary" />
        )}
      </Button>
      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: SILK_EASE }}
        className="w-full max-w-md space-y-6 relative z-10"
      >
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <Building2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">PropBill SaaS</h1>
          <p className="text-sm text-muted-foreground">
            Commercial Property Sub-Meter Billing &amp; Rent Ledger
          </p>
        </div>

        <Card className="border-border/80 shadow-[var(--card-shadow)]">
          <CardHeader>
            <CardTitle>Landlord Portal</CardTitle>
            <CardDescription>
              Sign in to manage properties, sub-meter utility bills, and monthly rent ledgers.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!configured && (
              <Alert variant="destructive">
                <AlertDescription>
                  Firebase is not configured. Populate <code>.env.local</code> with your Firebase keys.
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Tabs
              value={tab}
              onValueChange={(v) => {
                setTab(v as "signin" | "signup");
                setError(null);
              }}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign In</TabsTrigger>
                <TabsTrigger value="signup">Create Account</TabsTrigger>
              </TabsList>

              <TabsContent value="signin" className="pt-3">
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-email">Email</Label>
                    <Input
                      id="signin-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      spellCheck={false}
                      enterKeyHint="next"
                      required
                      placeholder="landlord@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-password">Password</Label>
                    <Input
                      id="signin-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      enterKeyHint="done"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={submitting || !configured}
                  >
                    {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Sign In
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="pt-3">
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-name">Landlord / Organization Name</Label>
                    <Input
                      id="signup-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      enterKeyHint="next"
                      required
                      placeholder="Sharma Commercial Complex"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      spellCheck={false}
                      enterKeyHint="next"
                      required
                      placeholder="landlord@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input
                      id="signup-password"
                      name="new-password"
                      type="password"
                      autoComplete="new-password"
                      enterKeyHint="done"
                      required
                      minLength={6}
                      placeholder="Minimum 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={submitting || !configured}
                  >
                    {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Create Landlord Account
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={submitting || !configured}
              onClick={handleGoogle}
            >
              Google Sign-In
            </Button>

            <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 space-y-2 text-center">
              <Link
                href="/dashboard?demo=1"
                className={cn(
                  buttonVariants({ variant: "secondary", size: "sm" }),
                  "w-full font-semibold"
                )}
              >
                <FlaskConical className="mr-1.5 h-4 w-4 text-primary" />
                Try Live Demo Sandbox (No Sign-Up Needed)
              </Link>
              <p className="text-[11px] text-muted-foreground">
                Test sample properties, carry-forwards, deductions &amp; UPI QR PDFs safely in your browser.
              </p>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground pt-1 text-center">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>
                {appCheckEnabled
                  ? "Protected by reCAPTCHA Enterprise & Admin Approval"
                  : "Admin-approved access \u2022 Multi-tenant isolated by account"}
              </span>
            </div>
          </CardContent>
        </Card>
      </m.div>
    </main>
  );
}
