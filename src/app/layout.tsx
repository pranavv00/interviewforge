import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import TopNav from "@/components/shell/TopNav";
import CommandPalette from "@/components/shell/CommandPalette";
import Footer from "@/components/Footer";
import { themeScript } from "@/components/shell/ThemeToggle";
import { getSearchIndex } from "@/lib/search-index";
import { SITE_URL } from "@/lib/site";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Interview Forge: DSA, System Design & AI Interview Prep",
    template: "%s · Interview Forge",
  },
  description:
    "Free, structured tech interview prep: DSA patterns, system design, AI engineering, plus AI mock interviews, code review and spaced repetition. No login.",
  keywords: [
    "DSA patterns", "system design interview", "AI mock interview", "coding interview prep",
    "LeetCode patterns", "AI engineering interview", "behavioral interview STAR", "spaced repetition",
  ],
  authors: [{ name: "Interview Forge" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Interview Forge",
    title: "Interview Forge: prep that sticks",
    description: "Structured notes, AI practice partners, and spaced repetition for tech interviews. Free, no login.",
  },
  twitter: { card: "summary_large_image", title: "Interview Forge", description: "Prep that sticks. Free, no login." },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0b" },
    { media: "(prefers-color-scheme: light)", color: "#fbfaf8" },
  ],
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Interview Forge",
  url: SITE_URL,
  description: "Free, structured tech interview preparation with AI practice tools.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const searchIndex = getSearchIndex();

  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body className="min-h-dvh bg-bg text-fg">
        <TopNav />
        <main id="main" className="min-h-[70vh]">{children}</main>
        <Footer />
        <CommandPalette items={searchIndex} />
        <Analytics />
      </body>
    </html>
  );
}
