"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { 
  Code, 
  Server, 
  Layers, 
  Terminal, 
  Cpu, 
  ArrowRight, 
  Sparkles,
  Zap,
  Star,
  Globe
} from "lucide-react";
import BackButton from "@/components/BackButton";


const ROLES = [
  {
    id: "frontend-engineer",
    title: "Frontend Engineer",
    description: "Master the art of building stunning, performant web interfaces with React, Next.js, and modern CSS.",
    icon: Globe,
    color: "from-blue-500 to-indigo-600",
    stats: "8 Phases • Senior Level",
    tags: ["UI/UX", "Optimization", "React"]
  },
  {
    id: "backend-engineer",
    title: "Backend Engineer",
    description: "Dive deep into distributed systems, API design, and scalable database architecture.",
    icon: Server,
    color: "from-emerald-500 to-teal-600",
    stats: "8 Phases • Professional",
    tags: ["Scalability", "APIs", "DB"]
  },
  {
    id: "fullstack-engineer",
    title: "Fullstack Engineer",
    description: "Bridge the gap between client and server. Build complete end-to-end SaaS products.",
    icon: Layers,
    color: "from-purple-500 to-rose-600",
    stats: "7 Phases • Full Cycle",
    tags: ["Products", "SaaS", "DevOps"]
  },
  {
    id: "dsa-placement",
    title: "DSA + Placement",
    description: "The ultimate guide to crushing technical interviews at top-tier product companies.",
    icon: Terminal,
    color: "from-amber-500 to-orange-600",
    stats: "7 Phases • Interview Ready",
    tags: ["Algorithms", "Patterns", "LeetCode"]
  },
  {
    id: "system-design",
    title: "System Design",
    description: "Learn to design massive systems that handle millions of requests every second.",
    icon: Cpu,
    color: "from-rose-500 to-purple-600",
    stats: "7 Phases • Architect",
    tags: ["Distributed", "Case Studies", "Scale"]
  }
];

export default function RoadmapsIndex() {
  return (
    <div className="min-h-screen pb-32">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pt-8 sm:pt-12">
          <BackButton href="/" label="Home" />
        </div>
        {/* Header Section */}
        <header className="py-16 sm:py-24 text-center relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-blue-600/10 blur-[120px] rounded-full -z-10 animate-pulse" />
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-black uppercase tracking-[0.3em] mb-12 shadow-2xl"
          >
            <Sparkles className="w-4 h-4" />
            Forge Your Destiny
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl sm:text-7xl md:text-9xl font-black text-white mb-8 tracking-tighter leading-[0.8]"
          >
            MASTER THE <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-purple-400 to-rose-400">MODERN STACK</span>
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-neutral-500 text-xl md:text-2xl max-w-2xl mx-auto leading-relaxed font-medium"
          >
            Industry-grade blueprints designed to turn ambitious developers into cracked senior engineers.
          </motion.p>
        </header>

        {/* Roles Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          {ROLES.map((role, index) => (
            <motion.div
              key={role.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 * index }}
              className="group"
            >
              <Link href={`/roadmaps/${role.id}`} className="block h-full">
                <div className="glass rounded-[32px] sm:rounded-[56px] p-6 sm:p-10 md:p-14 border border-white/5 h-full relative overflow-hidden transition-all duration-700 hover:border-white/20 hover:scale-[1.02] shadow-premium group-hover:shadow-[0_40px_100px_rgba(0,0,0,0.5)]">
                  {/* Hover Background Glow */}
                  <div className={`absolute top-0 right-0 w-80 h-80 bg-gradient-to-br ${role.color} opacity-0 group-hover:opacity-10 transition-opacity duration-700 blur-[80px] -translate-y-1/2 translate-x-1/2`} />
                  
                  <div className="relative z-10 h-full flex flex-col justify-between gap-12">
                    <div className="space-y-10">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                        <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-[20px] sm:rounded-[28px] bg-gradient-to-br ${role.color} flex items-center justify-center text-white shadow-2xl transition-transform duration-700 group-hover:scale-110 group-hover:-rotate-6`}>
                          <role.icon className="w-8 h-8 sm:w-10 sm:h-10" />
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {role.tags.map(tag => (
                            <span key={tag} className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-white/5 border border-white/10 text-[8px] sm:text-[9px] font-black text-neutral-400 uppercase tracking-widest">
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-4">
                        <span className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em]">{role.stats}</span>
                        <h2 className="text-3xl sm:text-5xl md:text-6xl font-black text-white tracking-tighter leading-none group-hover:text-blue-400 transition-colors">
                          {role.title.toUpperCase()}
                        </h2>
                        <p className="text-lg text-neutral-500 font-medium leading-relaxed max-w-md">
                          {role.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pt-10 sm:pt-12 border-t border-white/5 gap-6 sm:gap-0">
                      <div className="flex items-center gap-3">
                        <div className="flex -space-x-4">
                          {[1, 2, 3].map(i => (
                            <div key={i} className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-black border-2 border-[#050505] flex items-center justify-center overflow-hidden">
                              <div className="w-full h-full bg-white/5 animate-pulse" />
                            </div>
                          ))}
                        </div>
                        <span className="text-[9px] sm:text-[10px] font-black text-neutral-500 uppercase tracking-widest">Thousands Joined</span>
                      </div>
                      
                      <div className="flex items-center gap-3 text-white font-black text-[10px] sm:text-xs uppercase tracking-widest opacity-40 group-hover:opacity-100 group-hover:translate-x-2 transition-all">
                        Begin Forge
                        <ArrowRight className="w-4 h-4" />
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
          
          {/* Custom Track Placeholder */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.6 }}
              className="glass rounded-[40px] sm:rounded-[56px] p-10 md:p-14 border border-blue-500/20 flex flex-col items-center justify-center text-center gap-8 relative overflow-hidden group shadow-premium bg-blue-600/[0.02]"
            >
            <div className="absolute inset-0 bg-gradient-to-br from-blue-600/5 to-transparent pointer-events-none" />
            <div className="w-20 h-20 rounded-[28px] bg-white text-black flex items-center justify-center shadow-2xl">
              <Zap className="w-10 h-10" />
            </div>
            <div className="space-y-3">
              <h3 className="text-3xl font-black text-white tracking-tighter">REQUEST A TRACK</h3>
              <p className="text-sm text-neutral-500 font-medium max-w-[240px]">Need a custom roadmap for your specific tech stack? Let us know.</p>
            </div>
            <button className="px-8 py-4 rounded-2xl bg-white text-black font-black text-xs uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-xl">
              Submit Request
            </button>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
