"use client";

import React from "react";
import Link from "next/link";
import {
  BookOpen,
  Zap,
  Database,
  Terminal,
  Search,
  Settings,
  Layout,
  Lightbulb,
  Code2,
  ChevronRight,
  Layers,
  Folder,
  FileText
} from "lucide-react";
import { motion } from "framer-motion";

const ICON_MAP = {
  "BookOpen": BookOpen,
  "Zap": Zap,
  "Database": Database,
  "Terminal": Terminal,
  "Search": Search,
  "Settings": Settings,
  "Layout": Layout,
  "Lightbulb": Lightbulb,
  "Code2": Code2,
  "Layers": Layers,
  "Folder": Folder,
  "FileText": FileText
};

interface ModuleCardProps {
  title: string;
  description: string;
  count: number;
  href: string;
  iconName?: string;
  color: string;
  index: number;
}

export default function ModuleCard({ title, description, count, href, iconName, color, index }: ModuleCardProps) {
  const Icon = ICON_MAP[iconName as keyof typeof ICON_MAP] || BookOpen;
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
    >
      <Link
        href={href}
        className="group relative block p-6 sm:p-8 rounded-2xl sm:rounded-3xl bg-neutral-900/50 border border-neutral-800 hover:border-blue-500/50 transition-all overflow-hidden"
      >
        {/* Background Gradient */}
        <div className={`absolute -right-8 -top-8 w-32 h-32 rounded-full ${color} opacity-0 group-hover:opacity-10 blur-3xl transition-opacity`} />

        <div className="relative z-10">
          <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl ${color.replace('bg-', 'bg-')}/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
            <Icon className={`w-6 h-6 sm:w-7 sm:h-7 ${color.replace('bg-', 'text-')}`} />
          </div>

          <h3 className="text-xl sm:text-2xl font-bold text-white mb-3 group-hover:text-blue-400 transition-colors">{title}</h3>

          <p className="text-neutral-400 text-sm leading-relaxed mb-6 line-clamp-2">
            {description || "Explore this specialized track designed to sharpen your technical interview skills."}
          </p>

          <div className="flex items-center justify-between mt-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-500 bg-neutral-800/50 px-3 py-1 rounded-full">
              {count} {count === 1 ? 'Topic' : 'Topics'}
            </span>
            <div className="flex items-center gap-2 text-blue-400 font-medium text-sm group-hover:translate-x-1 transition-transform">
              Start Learning
              <ChevronRight className="w-4 h-4" />
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
