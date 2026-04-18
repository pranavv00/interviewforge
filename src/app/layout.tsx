import type { Metadata } from "next";
import { Geist, Geist_Mono, Silkscreen } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/Sidebar";
import { getAllContent } from "@/lib/content";
import { Analytics } from "@vercel/analytics/next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const silkscreen = Silkscreen({
  weight: ["400", "700"],
  variable: "--font-silkscreen",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://interviewforge.com"),
  title: {
    default: "Interview Forge | Complete DSA, System Design & Roadmaps",
    template: "%s | Interview Forge",
  },
  description: "From Noob to Cracked Techie. High-performance, structured preparation platform for technical interviews. Learn DSA, System Design, and Frontend/Backend roadmaps.",
  keywords: ["DSA Patterns", "System Design Interview", "Tech Interview Prep", "Java Interview", "C++ Memory Management", "Software Engineering Roadmaps", "LeetCode Explained"],
  authors: [{ name: "Interview Forge" }],
  creator: "Interview Forge",
  alternates: {
    canonical: "https://interviewforge.com",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://interviewforge.com",
    siteName: "Interview Forge",
    title: "Interview Forge | Cracked the Interview Already?",
    description: "Structured, high-performance tech interview notes. Stop scrolling, start cracking.",
    images: [{ url: "/og-image.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Interview Forge",
    description: "From Noob to Cracked Techie — Structured. Simple. Powerful.",
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "Interview Forge",
  "url": "https://interviewforge.com",
  "logo": "https://interviewforge.com/logo.png",
  "description": "Premium tech interview preparation platform for DSA and System Design.",
  "sameAs": [
    "https://twitter.com/interviewforge",
    "https://github.com/interviewforge"
  ]
};

import ClientLayout from "@/components/ClientLayout";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const dsaItems = getAllContent("dsa");
  const languagesItems = getAllContent("languages");
  const roadmapsItems = getAllContent("roadmaps");
  const systemDesignItems = getAllContent("system-design");

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${silkscreen.variable} antialiased dark`}
    >
      <body className="w-full min-h-screen bg-black text-white transition-colors overflow-x-hidden">
        <div className="w-full min-h-screen">
          <ClientLayout
            dsaItems={dsaItems}
            languagesItems={languagesItems}
            roadmapsItems={roadmapsItems}
            systemDesignItems={systemDesignItems}
          >
            {children}
          </ClientLayout>
        </div>
        <Analytics />
      </body>
    </html>
  );
}
