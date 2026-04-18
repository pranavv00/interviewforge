"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FileText,
  ChevronRight,
  ChevronDown,
  BookOpen,
  Code2,
  Map,
  Zap,
  Layers,
  Activity,
  Terminal,
  Globe
} from "lucide-react";
import Logo from "./Logo";
import { motion, AnimatePresence } from "framer-motion";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface NavItem {
  title: string;
  slug: string;
  type: 'file' | 'directory';
  children?: NavItem[];
  path: string;
}

interface SidebarProps {
  dsaItems: NavItem[];
  languagesItems: NavItem[];
  roadmapsItems: NavItem[];
  systemDesignItems: NavItem[];
  isOpen?: boolean;
  onClose?: () => void;
}

import GlobalSearch from "./GlobalSearch";
import { X } from "lucide-react";

export default function Sidebar({ dsaItems, languagesItems, roadmapsItems, systemDesignItems, isOpen = true, onClose }: SidebarProps) {
  const pathname = usePathname();

  const mainNav = [
    { title: "Roadmaps", icon: Map, items: roadmapsItems, href: "/roadmaps", color: "text-purple-400", bgColor: "bg-purple-400/10" },
    { title: "DSA", icon: BookOpen, items: dsaItems, href: "/dsa", color: "text-blue-400", bgColor: "bg-blue-400/10" },
    { title: "System Design", icon: Layers, items: systemDesignItems, href: "/system-design", color: "text-indigo-400", bgColor: "bg-indigo-400/10" },
    { title: "Languages", icon: Code2, items: languagesItems, href: "/languages", color: "text-emerald-400", bgColor: "bg-emerald-400/10" },
    { title: "Arena", icon: Zap, items: [], href: "/arena", color: "text-amber-400", bgColor: "bg-amber-400/10" },
  ];

  return (
    <aside className={cn(
      "fixed left-0 top-0 h-screen w-72 bg-[#0a0a0a] border-r border-[#1f1f1f] flex flex-col z-50 overflow-hidden shadow-2xl transition-all duration-500 ease-[0.16,1,0.3,1]",
      isOpen ? "translate-x-0 opacity-100" : "-translate-x-full opacity-0 lg:translate-x-0 lg:opacity-100"
    )}>
      {/* Header with Premium Glassmorphism */}
      <div className="px-5 py-8 bg-[#0a0a0a]/40 backdrop-blur-2xl border-b border-[#1f1f1f] sticky top-0 z-10 glint">
        <div className="flex items-center justify-between mb-8">
          <Logo />


          {onClose && (
            <button
              onClick={onClose}
              className="lg:hidden p-2 text-neutral-500 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <GlobalSearch />
      </div>

      <nav className="flex-1 overflow-y-auto px-4 py-8 space-y-10 scrollbar-hide">
        <div>
          <p className="px-4 text-[10px] uppercase font-black text-neutral-600 tracking-[0.2em] mb-4">Curriculum</p>
          <div className="space-y-1">
            {mainNav.map((section) => (
              <div key={section.title} className="space-y-1">
                <Link
                  href={section.href}
                  className={cn(
                    "flex items-center justify-between px-4 py-2.5 rounded-xl text-[13px] font-semibold transition-all group",
                    pathname.startsWith(section.href)
                      ? `${section.bgColor} ${section.color}`
                      : "text-neutral-500 hover:text-white hover:bg-white/5"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <section.icon className={cn("w-4 h-4 transition-transform group-hover:scale-110", pathname.startsWith(section.href) ? section.color : "text-neutral-500")} />
                    {section.title}
                  </div>
                  {pathname.startsWith(section.href) && (
                    <motion.div
                      layoutId="active-indicator"
                      className={cn("w-1 h-1 rounded-full", section.color.replace('text-', 'bg-'))}
                    />
                  )}
                </Link>

                {pathname.startsWith(section.href) && section.items.length > 0 && (
                  <div className="ml-5 pl-4 border-l border-white/5 space-y-0.5 py-1">
                    {section.items.map((item) => (
                      <RecursiveNavItem key={item.path} item={item} depth={0} currentPath={pathname} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="px-4 text-[10px] uppercase font-black text-neutral-600 tracking-[0.2em] mb-4">Resources</p>
          <div className="space-y-1">
            <Link href="/guides" className="flex items-center gap-3 px-4 py-2.5 text-[13px] font-semibold text-neutral-500 hover:text-white hover:bg-white/5 rounded-xl transition-all">
              <FileText className="w-4 h-4 text-neutral-500" />
              Interview Guides
            </Link>
            <Link href="/blogs" className="flex items-center gap-3 px-4 py-2.5 text-[13px] font-semibold text-neutral-500 hover:text-white hover:bg-white/5 rounded-xl transition-all">
              <Globe className="w-4 h-4 text-neutral-500" />
              Expert Blogs
            </Link>
          </div>
        </div>
      </nav>

      {/* Footer Support Card */}
      <div className="p-4 mt-auto border-t border-white/5 bg-[#050505]/50 backdrop-blur-md">
        <div className="p-4 rounded-2xl bg-gradient-to-br from-neutral-900 to-black border border-white/5 relative overflow-hidden group cursor-pointer">
          <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-all duration-500">
            <Zap className="w-12 h-12 text-blue-500 fill-blue-500" />
          </div>
          <div className="relative z-10">
            <p className="text-[10px] uppercase font-bold text-blue-500 tracking-widest mb-1">Upgrade</p>
            <p className="text-xs text-white font-bold leading-tight">Master Classes</p>
            <p className="text-[10px] text-neutral-500 mt-1 leading-snug">Advanced System Design Forges.</p>
          </div>
        </div>
      </div>
    </aside>
  );
}


function RecursiveNavItem({ item, depth, currentPath }: { item: NavItem; depth: number; currentPath: string }) {
  // Auto-open if we are in this section or deeper
  const defaultOpen = currentPath.includes(item.slug) || (depth === 0 && currentPath.startsWith('/' + item.path.split('/')[0]));
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const isDirectory = item.type === 'directory';
  const isActive = currentPath === `/${item.path.replace(/\.md$/, '')}`;

  const toggleOpen = (e: React.MouseEvent) => {
    if (isDirectory) {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
    }
  };

  return (
    <div className="ml-1">
      <Link
        href={isDirectory ? "#" : `/${item.path.replace(/\.md$/, '')}`}
        onClick={toggleOpen}
        className={cn(
          "flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[12px] transition-all group",
          isActive
            ? "text-blue-400 font-bold bg-blue-400/5 shadow-[0_0_15px_rgba(96,165,250,0.05)]"
            : "text-neutral-500 hover:text-neutral-300"
        )}
      >
        <span className="flex-shrink-0">
          {isDirectory ? (
            <div className="w-3 h-3 flex items-center justify-center">
              {isOpen ? <ChevronDown className="w-2.5 h-2.5 opacity-50" /> : <ChevronRight className="w-2.5 h-2.5 opacity-30" />}
            </div>
          ) : (
            <div className={cn("w-1 h-1 rounded-full", isActive ? "bg-blue-400 scale-125" : "bg-neutral-800 group-hover:bg-neutral-600 transition-all")} />
          )}
        </span>
        <span className="truncate">{item.title}</span>
      </Link>

      <AnimatePresence>
        {isDirectory && isOpen && item.children && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-l border-white/5 ml-4"
          >
            {item.children.map((child) => (
              <RecursiveNavItem key={child.path} item={child} depth={depth + 1} currentPath={currentPath} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
