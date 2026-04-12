"use client";

import React from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Circle, ChevronRight } from "lucide-react";

interface TimelineStep {
  id: number;
  title: string;
  description: string;
  skills: string[];
  project: string;
  resources?: {
    type: 'youtube' | 'article' | 'practice';
    title: string;
    url: string;
  }[];
}

interface RoadmapTimelineProps {
  steps: TimelineStep[];
}

export default function RoadmapTimeline({ steps }: RoadmapTimelineProps) {
  return (
    <div className="relative space-y-12 pb-20">
      {/* Central Line */}
      <div className="absolute left-6 top-10 bottom-0 w-[2px] bg-gradient-to-b from-blue-500/20 via-neutral-800 to-transparent -z-10" />
      
      {steps.map((step, index) => (
        <motion.div 
          key={step.id}
          initial={{ opacity: 0, x: -20 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: index * 0.1 }}
          className="relative pl-16 group"
        >
          {/* Dot */}
          <div className="absolute left-0 top-1 w-12 h-12 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-neutral-900 border-2 border-neutral-800 flex items-center justify-center group-hover:border-blue-500 transition-all duration-500 shadow-2xl relative z-10">
              <span className="text-sm font-black text-white">{step.id}</span>
            </div>
            {/* Animated Ring */}
            <div className="absolute inset-0 rounded-full border border-blue-500 scale-100 group-hover:scale-150 opacity-0 group-hover:opacity-0 transition-all duration-700" />
            <div className="absolute inset-0 rounded-full bg-blue-500/20 scale-0 group-hover:scale-100 transition-transform duration-500" />
          </div>

          {/* Content Card */}
          <div className="bg-[#0A0A0A] p-10 rounded-[40px] border border-neutral-900 hover:border-blue-500/30 transition-all hover:bg-neutral-900/40 shadow-2xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 mb-10">
              <div>
                <div className="flex items-center gap-4 mb-3">
                  <h3 className="text-3xl font-black text-white tracking-tighter">
                    {step.title}
                  </h3>
                  <div className="px-3 py-1 bg-blue-500/10 text-blue-400 text-[10px] font-black uppercase tracking-widest rounded-full border border-blue-500/10">
                    Step {step.id}
                  </div>
                </div>
                <p className="text-neutral-500 text-lg leading-relaxed max-w-2xl">
                  {step.description}
                </p>
              </div>
              
              <div className="flex-shrink-0">
                <div className="p-6 rounded-3xl bg-neutral-900 border border-neutral-800 group/project cursor-pointer hover:bg-neutral-800 transition-all min-w-[240px]">
                  <p className="text-[10px] uppercase font-black text-neutral-600 tracking-[0.2em] mb-3">Milestone Project</p>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white pr-4">{step.project}</span>
                    <ChevronRight className="w-4 h-4 text-neutral-500 group-hover/project:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
              <div className="space-y-6">
                <h4 className="text-[10px] uppercase font-black tracking-widest text-neutral-700">Core Concepts & Skills</h4>
                <div className="flex flex-wrap gap-2">
                  {step.skills.map(skill => (
                    <span key={skill} className="px-4 py-2 bg-white/5 text-neutral-400 text-xs font-bold rounded-xl border border-white/5 hover:text-white transition-colors">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {step.resources && (
                <div className="space-y-6">
                  <h4 className="text-[10px] uppercase font-black tracking-widest text-neutral-700">Hand-Picked Resources</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {step.resources.map((res, i) => (
                      <a 
                        key={i}
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-3 p-3 rounded-2xl bg-neutral-900 border border-neutral-800 hover:border-neutral-700 hover:bg-neutral-800 transition-all group/res"
                      >
                        <div className="w-8 h-8 rounded-lg bg-neutral-800 flex items-center justify-center text-neutral-400 group-hover/res:text-white transition-colors">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-white text-[11px] font-bold truncate">{res.title}</p>
                          <p className="text-neutral-600 text-[9px] uppercase font-black tracking-widest">{res.type}</p>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
