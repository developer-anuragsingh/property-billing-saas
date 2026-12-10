"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { m } from "motion/react";
import {
  ArrowLeft,
  Building2,
  FlaskConical,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  User,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { SILK_EASE } from "@/components/motion/motion-provider";
import { useTheme } from "@/components/theme/theme-provider";
import { CorbelMesh, CorbelPaletteSwitcher } from "@/components/ui/corbel-primitives";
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
  const { resolvedColorScheme, surfacePalette, toggleColorScheme } = useTheme();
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
      <main
        data-theme={resolvedColorScheme}
        data-palette={surfacePalette}
        className="cb relative isolate min-h-screen flex items-center justify-center"
      >
        <CorbelMesh fixed />
        <Loader2 className="h-6 w-6 animate-spin text-[var(--cb-muted)]" />
      </main>
    );
  }

  return (
    <main
      data-theme={resolvedColorScheme}
      data-palette={surfacePalette}
      className="cb relative isolate min-h-screen flex items-center justify-center px-4 pb-10 pt-20"
    >
      <CorbelMesh fixed />

      <div className="fixed inset-x-0 top-0 z-20 mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link href="/" className="cb-btn cb-btn-sm">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </Link>

        <div className="flex items-center gap-2">
          <CorbelPaletteSwitcher className="hidden sm:inline-flex" />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={
              resolvedColorScheme === "dark"
                ? "Switch to Light Mode"
                : "Switch to Dark Mode"
            }
            className="h-9 w-9 rounded-full bg-[var(--cb-glass-2)] border-[var(--cb-line-2)]"
            title={resolvedColorScheme === "dark" ? "Light Mode" : "Dark Mode"}
            onClick={(e) => toggleColorScheme(e.currentTarget)}
          >
            {resolvedColorScheme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--cb-primary)]" />
            )}
          </Button>
        </div>
      </div>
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

        <Card className="cb-pane border-0 shadow-none bg-[var(--cb-glass-2)]">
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
                <TabsTrigger value="signin" className="gap-1.5">
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign In
                </TabsTrigger>
                <TabsTrigger value="signup" className="gap-1.5">
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Create Account
                </TabsTrigger>
              </TabsList>

              <TabsContent value="signin" className="pt-3">
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-email" className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      Email
                    </Label>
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
                    <Label htmlFor="signin-password" className="inline-flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      Password
                    </Label>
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
                    {submitting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <LogIn className="mr-2 h-4 w-4" aria-hidden="true" />
                    )}
                    Sign In
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="pt-3">
                <form onSubmit={handleSubmit} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-name" className="inline-flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      Landlord / Organization Name
                    </Label>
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
                    <Label htmlFor="signup-email" className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      Email
                    </Label>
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
                    <Label htmlFor="signup-password" className="inline-flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      Password
                    </Label>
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
                    {submitting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <UserPlus className="mr-2 h-4 w-4" aria-hidden="true" />
                    )}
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
              <svg
                viewBox="0 0 24 24"
                className="mr-2 h-4 w-4 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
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
