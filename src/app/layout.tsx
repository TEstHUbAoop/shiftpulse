import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const siteUrl = (
  process.env.NEXT_PUBLIC_APP_URL || "https://shiftpulse-drab.vercel.app"
).replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ShiftPulse — Async Proof-of-Work & Cross-Border Ledger for Remote Workers",
    template: "%s | ShiftPulse",
  },
  description:
    "Trust-first shift timer without spyware. Automate daily client standup emails, plan US/UK/AU/Manila timezone overlaps, and generate cross-border USD/AUD/GBP invoices with live PHP FX & BIR tax CSV ledgers.",
  keywords: [
    "async proof of work tracker",
    "remote worker time tracker no spyware",
    "virtual assistant shift timer Philippines",
    "automated daily standup email to client",
    "freelancer BIR tax ledger PHP",
    "multi timezone overlap planner Manila US UK AU",
    "cross border freelancer invoice generator",
    "ShiftPulse",
  ],
  authors: [{ name: "ShiftPulse" }],
  creator: "ShiftPulse",
  publisher: "ShiftPulse",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  alternates: {
    canonical: "/",
  },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? {
        verification: {
          google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
        },
      }
    : {}),
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "ShiftPulse",
    title: "ShiftPulse — Async Proof-of-Work & Cross-Border Ledger",
    description:
      "Replace invasive screenshot trackers with automated boss standup reports, multi-timezone overlap planning, and BIR-ready cross-border invoicing.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ShiftPulse — Async Proof-of-Work & Cross-Border Ledger",
    description:
      "Trust-first shift timer, automated boss standup emails, multi-timezone planner, and USD/AUD/GBP to PHP tax ledger for remote workers.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F3F5F8] text-[#0F172A] antialiased selection:bg-emerald-500/20 selection:text-emerald-900">
        {children}
      </body>
    </html>
  );
}
