import type { Metadata, Viewport } from "next";
import {
  Antic,
  DM_Sans,
  Geist,
  Geist_Mono,
  IBM_Plex_Mono,
  Inter,
  JetBrains_Mono,
  Montserrat,
  Open_Sans,
  Outfit,
  Plus_Jakarta_Sans,
  Source_Code_Pro,
} from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/auth/auth-provider";
import { MotionProvider } from "@/components/motion/motion-provider";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ToastProvider } from "@/components/ui/toast-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
});

const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
});

const sourceCodePro = Source_Code_Pro({
  variable: "--font-source-code-pro",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const antic = Antic({
  variable: "--font-antic",
  weight: "400",
  subsets: ["latin"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

export const viewport: Viewport = {
  colorScheme: "light dark",
};

export const metadata: Metadata = {
  title: "PropBill SaaS — Commercial Property Billing & Rent Ledger",
  description:
    "Multi-property commercial sub-meter electricity billing, shared facility charges, rent tracking, and PDF/CSV exports for landlords.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const fontVars = [
    geistSans.variable,
    geistMono.variable,
    dmSans.variable,
    montserrat.variable,
    inter.variable,
    plusJakarta.variable,
    openSans.variable,
    sourceCodePro.variable,
    jetbrainsMono.variable,
    outfit.variable,
    antic.variable,
    ibmPlexMono.variable,
  ].join(" ");

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${fontVars} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans">
        <MotionProvider>
          <ToastProvider>
            <ThemeProvider>
              <AuthProvider>{children}</AuthProvider>
            </ThemeProvider>
          </ToastProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
