"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { 
  CheckCircle2, 
  ChevronRight, 
  Clock, 
  Target, 
  Share2, 
  ArrowLeft,
  ArrowRight,
  List,
  Sparkles,
  Zap,
  Bookmark
} from "lucide-react";
import MarkdownRenderer from "./MarkdownRenderer";
import { useProgress } from "@/lib/useProgress";
import Link from "next/link";

interface ModuleViewProps {
  title: string;
  content: string;
  path: string;
  nextTopic?: { title: string; href: string };
  prevTopic?: { title: string; href: string };
  metadata?: any;
}

export default function ModuleView({ 
  title, 
  content, 
  path, 
  nextTopic, 
  prevTopic,
  metadata 
}: ModuleViewProps) {
  const { toggleTopicCompletion, isCompleted, progress } = useProgress();
  const [activeHeading, setActiveHeading] = useState("");
  const completed = isCompleted(path);

  // Extract headings for TOC
  const headings = content.match(/^##\s+.+$/gm) || [];

  // Table of Contents Scroll Protection
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveHeading(entry.target.id);
          }
        });
      },
      { rootMargin: '-10% 0% -80% 0%' }
    );

    document.querySelectorAll('h2').forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [content]);

  // Calculate section progress
  const categoryPath = path.split('/').slice(0, 2).join('/'); // e.g., "dsa/arrays"
  const categoryTopics = progress.completedTopics.filter(t => t.startsWith(categoryPath));
  // Note: We don't have total category count easily here, but we can show completion badge/status

  return (
    <div className="flex flex-col lg:grid lg:grid-cols-12 gap-16 relative">
      {/* 1. Center Content (Main Learning Area) */}
      <div className="lg:col-span-8 flex-1 min-w-0 animate-slide-up">
        <header className="mb-8 sm:mb-16 px-4 lg:px-0">
          <div className="flex items-center gap-4 mb-6 sm:mb-8">
            <div className="px-3 py-1 sm:px-4 sm:py-1.5 bg-blue-500/10 text-blue-400 text-[10px] sm:text-[11px] font-black uppercase tracking-[0.2em] rounded-full border border-blue-500/10 shadow-sm">
              {metadata?.category || "Core Module"}
            </div>
            <div className="w-1.5 h-1.5 rounded-full bg-neutral-800" />
            <div className="flex items-center gap-2 text-[11px] sm:text-[12px] text-neutral-500 font-bold tracking-tight">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              12 min forge
            </div>
          </div>
          
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tighter mb-6 sm:mb-8 leading-[1.1] text-balance">
            {title}
          </h1>
          
          {metadata?.description && (
            <p className="text-lg sm:text-xl text-neutral-500 leading-relaxed font-medium max-w-2xl">
              {metadata.description}
            </p>
          )}
        </header>

        <main className="relative px-4 lg:px-0">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 blur-[100px] -z-10" />
          
          <div className="prose max-w-none">
            <MarkdownRenderer content={content} />
          </div>
          
          {/* Module Navigation Cards */}
          <div className="mt-16 sm:mt-24 grid grid-cols-1 md:grid-cols-2 gap-6 pb-20 border-t border-white/5 pt-12 sm:pt-16 px-4 lg:px-0">
            {prevTopic ? (
              <Link href={prevTopic.href} className="p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] transition-all group">
                <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-[0.2em] mb-4 flex items-center gap-2">
                  <ArrowLeft className="w-3 h-3 transition-transform group-hover:-translate-x-1" /> Back
                </span>
                <span className="text-base sm:text-lg font-bold text-white group-hover:text-blue-400 transition-colors block">{prevTopic.title}</span>
              </Link>
            ) : <div className="hidden md:block" />}

            {nextTopic ? (
              <Link href={nextTopic.href} className="p-6 sm:p-8 rounded-[24px] sm:rounded-[32px] bg-white/[0.02] border border-white/10 hover:border-blue-500/30 hover:bg-white/[0.04] transition-all group text-right">
                <span className="text-[10px] uppercase font-bold text-neutral-500 tracking-[0.2em] mb-4 flex items-center gap-2 justify-end">
                  Continue <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
                </span>
                <span className="text-base sm:text-lg font-bold text-white group-hover:text-blue-400 transition-colors block">{nextTopic.title}</span>
              </Link>
            ) : <div className="hidden md:block" />}
          </div>
        </main>
      </div>

      {/* 2. Right Sticky Panel (Actions & Insights) */}
      <aside className="lg:col-span-4 lg:sticky lg:top-8 h-fit space-y-6 sm:space-y-8 animate-slide-up [animation-delay:200ms] px-4 lg:px-0">
        {/* Progress & Actions */}
        <div className="surface-card p-6 sm:p-8 shadow-premium backdrop-blur-3xl">
          <div className="mb-10">
            <div className="flex items-center justify-between mb-6">
              <h4 className="text-[11px] uppercase font-black text-neutral-500 tracking-[0.2em]">Module Status</h4>
              {completed && <span className="text-[10px] font-bold text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-full">Forged</span>}
            </div>
            
            <button 
              onClick={() => toggleTopicCompletion(path)}
              className={cn(
                "w-full py-4 rounded-2xl font-black text-[13px] uppercase tracking-[0.1em] transition-all flex items-center justify-center gap-3 shadow-2xl",
                completed 
                  ? "bg-emerald-500 text-white shadow-emerald-500/20" 
                  : "bg-white text-black hover:bg-neutral-100 hover:scale-[1.02] active:scale-[0.98]"
              )}
            >
              {completed ? (
                <>
                  <CheckCircle2 className="w-5 h-5" />
                  Completed
                </>
              ) : (
                <>
                  <Target className="w-5 h-5" />
                  Mark Complete
                </>
              )}
            </button>
          </div>

          {/* Table of Contents */}
          <div className="space-y-6 pt-10 border-t border-white/5">
            <div className="flex items-center gap-2 text-neutral-500 mb-6">
              <List className="w-4 h-4" />
              <p className="text-[10px] uppercase font-bold tracking-[0.2em]">Table of Contents</p>
            </div>
            <ul className="space-y-4">
              {headings.length > 0 ? headings.map((h, i) => {
                const t = h.replace(/^##\s+/, '');
                const id = t.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
                const isActive = activeHeading === id;
                return (
                  <li key={i}>
                    <a 
                      href={`#${id}`} 
                      className={cn(
                        "text-[13px] transition-all block pl-4 border-l-2 relative",
                        isActive 
                          ? "text-blue-400 font-bold border-blue-500 bg-blue-500/5 py-1" 
                          : "text-neutral-500 hover:text-neutral-300 border-white/5"
                      )}
                    >
                      {t}
                    </a>
                  </li>
                );
              }) : (
                <li className="text-[12px] text-neutral-600 italic">No sub-sections found</li>
              )}
            </ul>
          </div>
        </div>

        {/* Global Insight Card */}
        <div className="surface-card p-8 relative overflow-hidden group cursor-pointer hover:border-blue-500/20 transition-all">
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-blue-400 mb-3">
              <Sparkles className="w-4 h-4" />
              <h4 className="text-[11px] font-black uppercase tracking-widest italic">Forge Pulse</h4>
            </div>
            <p className="text-xs text-neutral-400 leading-relaxed font-medium">
              This module is part of your **Target Performance** path. Maintain the streak to unlock more nodes.
            </p>
          </div>
          <div className="absolute top-0 right-0 p-4 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity">
            <Zap className="w-20 h-20 text-blue-500" />
          </div>
        </div>
      </aside>
    </div>
  );
}

function cn(...inputs: (string | boolean | undefined)[]) {
  return inputs.filter(Boolean).join(" ");
}
