"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Sidebar, { NavItem } from "@/components/Sidebar";
import Footer from "@/components/Footer";
import { motion, AnimatePresence } from "framer-motion";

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

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden">
      <AnimatePresence mode="wait">
        {!isHomePage && (
          <motion.div
            initial={{ x: -300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -300, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="fixed left-0 top-0 h-screen z-50"
          >
            <Sidebar
              dsaItems={dsaItems}
              languagesItems={languagesItems}
              roadmapsItems={roadmapsItems}
              systemDesignItems={systemDesignItems}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <main
        className={`flex-1 relative min-h-screen transition-all duration-500 ease-[0.16, 1, 0.3, 1] ${isHomePage ? "ml-0" : "lg:ml-72"
          }`}
      >
        <div className="absolute top-0 left-0 w-full h-[1000px] bg-gradient-to-b from-blue-600/5 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-0 right-0 w-full h-[1000px] bg-gradient-to-b from-purple-600/5 via-transparent to-transparent pointer-events-none" />

        <div className={`max-w-7xl mx-auto px-6 lg:px-12 py-16 relative flex flex-col min-h-screen ${isHomePage ? "w-full" : ""}`}>
          <div className="flex-1">
            {children}
          </div>
          <Footer />
        </div>
      </main>
    </div>
  );
}
