"use client";

import { useEffect, useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { m } from "motion/react";
import { Building2, Loader2, Moon, ShieldCheck, Sun } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { SILK_EASE } from "@/components/motion/motion-provider";
import { useTheme } from "@/components/theme/theme-provider";
import { useCursorTorch } from "@/lib/use-scroll-spotlight";
import { isAppCheckConfigured } from "@/lib/firebase";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
  const { onPointerMove, onPointerLeave } = useCursorTorch();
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

  const backdropStreams = [
    { left: "8%", height: "110px", duration: "7.5s", delay: "0s" },
    { left: "17%", height: "150px", duration: "9.2s", delay: "-3s" },
    { left: "26%", height: "95px", duration: "6.8s", delay: "-1.5s" },
    { left: "38%", height: "140px", duration: "8.8s", delay: "-5s" },
    { left: "51%", height: "120px", duration: "7.9s", delay: "-2.2s" },
    { left: "64%", height: "165px", duration: "10.1s", delay: "-4.1s" },
    { left: "75%", height: "105px", duration: "7.2s", delay: "-0.8s" },
    { left: "84%", height: "145px", duration: "9.5s", delay: "-6s" },
    { left: "92%", height: "115px", duration: "8.1s", delay: "-2.9s" },
  ];

  return (
    <main className="min-h-screen flex items-center justify-center bg-muted/30 p-4 relative overflow-hidden">
      {/* Battery-friendly subtle ambient streaks + glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-tone-collected-accent/10 blur-3xl" />
        {backdropStreams.map((s, idx) => (
          <span
            key={idx}
            className="backdrop-stream absolute top-0 w-px bg-gradient-to-b from-transparent via-primary/45 to-transparent"
            style={
              {
                left: s.left,
                height: s.height,
                "--stream-duration": s.duration,
                "--stream-delay": s.delay,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <Button
        type="button"
        variant="outline"
        size="icon"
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
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: SILK_EASE }}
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

        <Card
          onPointerMove={onPointerMove}
          onPointerLeave={onPointerLeave}
          style={
            {
              "--glow": "var(--primary)",
              "--torch-color": "var(--primary)",
            } as CSSProperties
          }
          className="edge-spotlight cursor-torch relative overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-primary/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="dot-mesh-tr pointer-events-none absolute right-0 top-0 h-24 w-36 text-primary opacity-35"
          />
          <CardHeader className="relative z-10">
            <CardTitle>Landlord Portal</CardTitle>
            <CardDescription>
              Sign in to manage properties, sub-meter utility bills, and monthly rent ledgers.
            </CardDescription>
          </CardHeader>
          <CardContent className="relative z-10 space-y-4">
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
                      type="email"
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
                      type="password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full cta-sheen"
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
                      type="text"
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
                      type="email"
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
                      type="password"
                      required
                      minLength={6}
                      placeholder="Minimum 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full cta-sheen"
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
