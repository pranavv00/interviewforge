"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Sidebar, { NavItem } from "@/components/Sidebar";
import Footer from "@/components/Footer";
import { Menu, X } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ClientLayoutProps {
  children: React.ReactNode;
  dsaItems: NavItem[];
  languagesItems: NavItem[];
  roadmapsItems: NavItem[];
  systemDesignItems: NavItem[];
}

export default function ClientLayout({
  children,
  dsaItems,
  languagesItems,
  roadmapsItems,
  systemDesignItems
}: ClientLayoutProps) {
  const pathname = usePathname();
  const isHomePage = pathname === "/";
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false);

  // Close sidebar on path change
  React.useEffect(() => {
    setIsSidebarOpen(false);
  }, [pathname]);

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden">
      {!isHomePage && (
        <>
          {/* Mobile Backdrop */}
          <div
            onClick={() => setIsSidebarOpen(false)}
            className={cn(
              "fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-300",
              isSidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            )}
          />

          <Sidebar
            dsaItems={dsaItems}
            languagesItems={languagesItems}
            roadmapsItems={roadmapsItems}
            systemDesignItems={systemDesignItems}
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
          />

        </>
      )}

      {!isHomePage && (
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="fixed bottom-8 right-8 z-[60] w-14 h-14 bg-white text-black rounded-full shadow-[0_0_50px_rgba(255,255,255,0.2)] flex items-center justify-center lg:hidden hover:scale-110 active:scale-95 transition-all outline-none border-none group"
        >
          {isSidebarOpen ? (
            <X className="w-6 h-6 transition-transform group-hover:rotate-90 duration-300" />
          ) : (
            <Menu className="w-6 h-6" />
          )}
          <div className="absolute inset-0 bg-white/20 rounded-full scale-120 blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
        </button>
      )}

      <main
        className={`flex-1 relative min-h-screen transition-all duration-500 ease-[0.16, 1, 0.3, 1] ${isHomePage ? "ml-0" : "lg:ml-72"
          }`}
      >
        <div className="absolute top-0 left-0 w-full h-[1000px] bg-gradient-to-b from-blue-600/5 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-0 right-0 w-full h-[1000px] bg-gradient-to-b from-purple-600/5 via-transparent to-transparent pointer-events-none" />

        <div className={`w-full py-12 sm:py-16 relative flex flex-col min-h-screen ${isHomePage ? "w-full" : ""}`}>
          <div className="flex-1">
            {children}
          </div>
          <Footer />
        </div>
      </main>
    </div>
  );
}
