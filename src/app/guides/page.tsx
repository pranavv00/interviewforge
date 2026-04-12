"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  BookOpen, 
  Code2, 
  Layers, 
  Zap, 
  ArrowRight,
  TrendingUp,
  Target,
  CheckCircle2,
  ChevronRight,
  Sparkles,
  Search,
  Globe,
  ShieldCheck,
  Terminal,
  ExternalLink,
  MessageSquare,
  Layout,
  Cpu,
  Bookmark
} from "lucide-react";
import { motion, useMotionValue, useSpring, useMotionTemplate } from "framer-motion";
import { useProgress } from "@/lib/useProgress";

function SpotlightCard({ children, className, delay = 0 }: { children: React.ReactNode, className?: string, delay?: number }) {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  function handleMouseMove({ currentTarget, clientX, clientY }: React.MouseEvent) {
    const { left, top } = currentTarget.getBoundingClientRect();
    mouseX.set(clientX - left);
    mouseY.set(clientY - top);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.5 }}
      onMouseMove={handleMouseMove}
      className={`group relative surface-card glint overflow-hidden ${className}`}
    >
      <motion.div
        className="pointer-events-none absolute -inset-px rounded-3xl opacity-0 transition duration-300 group-hover:opacity-100"
        style={{
          background: useMotionTemplate`
            radial-gradient(
              650px circle at ${mouseX}px ${mouseY}px,
              rgba(59, 130, 246, 0.1),
              transparent 80%
            )
          `,
        }}
      />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}

const resourceCategories = [
  {
    title: "DSA Masterclass",
    icon: <Zap className="w-6 h-6 text-blue-500" />,
    description: "Foundational patterns and high-frequency problem sets curated by industry veterans.",
    resources: [
      { name: "NeetCode 150", link: "https://neetcode.io/practice", desc: "The definitive blind-75 expansion." },
      { name: "Striver's SDE Sheet", link: "https://takeuforward.org/interviews/strivers-sde-sheet-top-coding-interview-problems/", desc: "Comprehensive top-tier coverage." },
      { name: "Sean Prashad's Patterns", link: "https://seanprashad.com/leetcode-patterns/", desc: "Stable, community-vetted mapping for pattern recognition." }
    ]
  },
  {
    title: "System Design Core",
    icon: <Layers className="w-6 h-6 text-purple-500" />,
    description: "Architectural blueprints and scalability principles for modern distributed systems.",
    resources: [
      { name: "System Design Primer", link: "https://github.com/donnemartin/system-design-primer", desc: "The open-source gold standard." },
      { name: "ByteByteGo", link: "https://bytebytego.com/", desc: "Alex Xu's visual system breakdowns." },
      { name: "High Scalability", link: "http://highscalability.com/", desc: "Real-world tech stacks dissected." }
    ]
  },
  {
    title: "Behavioral & HR",
    icon: <MessageSquare className="w-6 h-6 text-emerald-500" />,
    description: "Human-centric engineering. STAR method guides and cultural fit mastery.",
    resources: [
      { name: "The STAR Method", link: "https://www.themuse.com/advice/star-method-interview-question", desc: "Framework for storytelling." },
      { name: "Tech Interview Handbook", link: "https://www.techinterviewhandbook.org/behavioral-interview-questions/", desc: "Community-driven HR prep." },
      { name: "Exponent", link: "https://www.tryexponent.com/", desc: "Mock interviews and behavioral tracks." }
    ]
  },
  {
    title: "Low Level & OS",
    icon: <Cpu className="w-6 h-6 text-amber-500" />,
    description: "Memory management, concurrency, and performance optimization internals.",
    resources: [
      { name: "Operating Systems Three Easy Pieces", link: "https://pages.cs.wisc.edu/~remzi/OSTEP/", desc: "The industry standard for OS internals." },
      { name: "C++ References", link: "https://en.cppreference.com/w/", desc: "Standard library internals for C++ hackers." },
      { name: "Concurrency in Go", link: "https://www.oreilly.com/library/view/concurrency-in-go/9781491941294/", desc: "Modern distributed language internals." }
    ]
  }
];

export default function GuidesPage() {
  const globalMouseX = useMotionValue(0);
  const globalMouseY = useMotionValue(0);
  const sprX = useSpring(globalMouseX, { damping: 30, stiffness: 200 });
  const sprY = useSpring(globalMouseY, { damping: 30, stiffness: 200 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      globalMouseX.set(e.clientX);
      globalMouseY.set(e.clientY);
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [globalMouseX, globalMouseY]);

  return (
    <div className="relative min-h-screen  pb-60">
      {/* Ambient Glow */}
      <motion.div 
        style={{ left: sprX, top: sprY }}
        className="fixed w-[800px] h-[800px] bg-blue-500/5 blur-[160px] rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2 z-0"
      />

      <div className="relative z-10 space-y-32 max-w-7xl mx-auto px-6">
        {/* Hero Section */}
        <section className="pt-32 lg:pt-48">
          <div className="text-center space-y-8">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="inline-flex items-center gap-2 px-4 py-1.5 glass rounded-full text-blue-500 font-black text-[10px] uppercase tracking-[0.5em] mb-4 border-white/5"
            >
              <Bookmark className="w-3.5 h-3.5" />
              Intelligence Repository
            </motion.div>
            
            <motion.h1 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-6xl lg:text-[100px] font-black text-white tracking-tighter leading-[0.9]"
            >
              Mastery <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-neutral-200 via-white to-neutral-500">
                Catalog.
              </span>
            </motion.h1>
            
            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="text-xl text-neutral-500 font-medium max-w-2xl mx-auto leading-relaxed"
            >
              Curated resource vectors for those who take technical mastery personally. 
              <br /><span className="text-white italic">&quot;Good is the enemy of Great.&quot;</span>
            </motion.p>
          </div>
        </section>

        {/* Bento Grid layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {resourceCategories.map((category, i) => (
            <SpotlightCard 
              key={category.title} 
              delay={i * 0.1}
              className={`p-10 lg:col-span-${i % 3 === 0 ? '8' : '4'} flex flex-col justify-between min-h-[400px]`}
            >
              <div className="space-y-8">
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 rounded-[24px] glass flex items-center justify-center shadow-2xl group-hover:rotate-3 transition-transform duration-700">
                    {category.icon}
                  </div>
                  <div>
                    <h3 className="text-3xl font-black text-white tracking-tighter">{category.title}</h3>
                    <p className="text-[10px] uppercase font-black tracking-[0.2em] text-neutral-600 mt-1">Resource Vector Alpha</p>
                  </div>
                </div>
                
                <p className="text-neutral-500 font-medium leading-relaxed max-w-md">{category.description}</p>
                
                <div className="space-y-4 pt-6">
                  {category.resources.map(res => (
                    <a 
                      key={res.name} 
                      href={res.link} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex items-start justify-between p-4 glass rounded-2xl hover:bg-white/5 transition-all group/item border-white/5"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-black text-white flex items-center gap-2">
                          {res.name}
                          <ExternalLink className="w-3 h-3 opacity-30 group-hover/item:opacity-100 transition-opacity" />
                        </p>
                        <p className="text-[11px] text-neutral-600 font-medium">{res.desc}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-800 group-hover/item:text-white transition-colors mt-1" />
                    </a>
                  ))}
                </div>
              </div>
            </SpotlightCard>
          ))}

          {/* Special "Submit" Bento Card */}
          <SpotlightCard delay={0.5} className="lg:col-span-12 p-16 bg-blue-600 border-none flex flex-col items-center text-center relative overflow-hidden group">
             <div className="relative z-10 space-y-6">
                <div className="w-20 h-20 bg-white rounded-[32px] flex items-center justify-center mx-auto shadow-2xl group-hover:scale-110 transition-transform">
                   <Code2 className="w-10 h-10 text-black" />
                </div>
                <h4 className="text-4xl font-black text-white tracking-tighter">Forge Collaborative Intelligence</h4>
                <p className="text-white/80 font-medium text-lg max-w-xl mx-auto">Found a high-signal resource that belongs here? Join our grid and help others scale.</p>
                <a 
                  href="mailto:gawandepranav27@gmail.com?subject=Forge Resource Vector Submission" 
                  className="px-12 py-4 bg-white text-black text-xs font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-neutral-100 transition-all active:scale-95 inline-block"
                >
                  Submit Resource Vector
                </a>
             </div>
             <Activity className="absolute bottom-0 right-0 w-80 h-80 text-white opacity-5 -mr-20 -mb-20 group-hover:rotate-12 transition-transform duration-1000" />
          </SpotlightCard>
        </div>

        {/* Footer Engagement */}
        <section className="text-center pb-40">
           <p className="text-[10px] font-black uppercase tracking-[0.5em] text-neutral-600 mb-8">End of Catalog</p>
           <Link href="/" className="inline-flex items-center gap-3 text-white font-black uppercase tracking-widest text-xs hover:gap-5 transition-all">
             <ChevronRight className="rotate-180" /> Return to Command Center
           </Link>
        </section>
      </div>
    </div>
  );
}

function Activity(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  );
}
