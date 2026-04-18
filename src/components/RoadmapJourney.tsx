"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  CheckCircle2, 
  Circle, 
  ChevronDown, 
  Trophy, 
  Zap, 
  Target, 
  ArrowRight, 
  PlayCircle, 
  Anchor,
  Sparkles,
  ChevronRight
} from "lucide-react";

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

interface RoadmapJourneyProps {
  roadmapId: string;
  steps: TimelineStep[];
}

export default function RoadmapJourney({ roadmapId, steps }: RoadmapJourneyProps) {
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [expandedStep, setExpandedStep] = useState<number | null>(1);
  const [isManualSelection, setIsManualSelection] = useState(false);
  const manualTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Load progress
  useEffect(() => {
    const saved = localStorage.getItem(`roadmap_progress_${roadmapId}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      setCompletedSteps(parsed);
      
      const firstUncompleted = steps.find(s => !parsed.includes(s.id));
      if (firstUncompleted) {
        setExpandedStep(firstUncompleted.id);
      }
    }
  }, [roadmapId, steps]);

  const toggleComplete = (stepId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const newCompleted = completedSteps.includes(stepId)
      ? completedSteps.filter(id => id !== stepId)
      : [...completedSteps, stepId];
    
    setCompletedSteps(newCompleted);
    localStorage.setItem(`roadmap_progress_${roadmapId}`, JSON.stringify(newCompleted));
  };

  const handleManualExpand = (stepId: number) => {
    setIsManualSelection(true);
    setExpandedStep(expandedStep === stepId ? null : stepId);
    
    // Reset manual flag after a period of no scrolling in case user wants auto-scroll back
    if (manualTimeoutRef.current) clearTimeout(manualTimeoutRef.current);
    manualTimeoutRef.current = setTimeout(() => setIsManualSelection(false), 2000);
  };

  const onStepEnter = (stepId: number) => {
    if (!isManualSelection) {
      setExpandedStep(stepId);
    }
  };

  const progressCount = completedSteps.length;
  const totalSteps = steps.length;
  const progressPercent = Math.round((progressCount / totalSteps) * 100);

  return (
    <div className="space-y-12 sm:space-y-24 py-12">
      {/* Premium Progress Dashboard */}
      <div className="max-w-4xl mx-auto glass rounded-[32px] sm:rounded-[50px] p-8 sm:p-14 border border-white/5 relative overflow-hidden shadow-[0_40px_100px_rgba(0,0,0,0.6)]">
        <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
          <Trophy className="w-64 h-64 rotate-12" />
        </div>
        
        <div className="relative z-10 flex flex-col md:flex-row items-end justify-between gap-12 mb-16">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-black uppercase tracking-[0.3em]">
               <Sparkles className="w-4 h-4 fill-blue-500/20" />
               Current Evolution
            </div>
            <h2 className="text-3xl sm:text-5xl md:text-6xl font-black text-white tracking-tighter leading-none">THE PATHWAY</h2>
            <p className="text-lg sm:text-xl text-neutral-500 font-medium max-w-md">Your structural journey through the engineering matrix.</p>
          </div>
          
          <div className="text-right flex flex-col items-end gap-2">
            <div className="text-5xl sm:text-7xl font-black text-white tracking-tighter tabular-nums leading-none">
                {progressPercent}<span className="text-xl sm:text-3xl text-neutral-700">%</span>
            </div>
            <p className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.4em]">Integrated Mastery</p>
          </div>
        </div>

        <div className="relative h-4 bg-white/5 rounded-full overflow-hidden border border-white/5 shadow-inner">
          <motion.div 
            className="absolute top-0 left-0 h-full bg-gradient-to-r from-purple-600 via-blue-600 to-emerald-600"
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 1.5, ease: "circOut" }}
          />
          <div className="absolute inset-0  opacity-20" />
        </div>
      </div>

      {/* Vertical Timeline Path */}
      <div className="relative max-w-6xl mx-auto px-6">
        {/* Central Vertical Line */}
        <div className="absolute left-1/2 top-0 bottom-0 w-[2px] -translate-x-1/2 bg-white/5 hidden lg:block">
           <motion.div 
             className="absolute top-0 left-0 w-full bg-gradient-to-b from-purple-500 via-blue-500 to-emerald-500 shadow-[0_0_20px_rgba(59,130,246,0.3)]"
             initial={{ height: 0 }}
             animate={{ height: `${(progressCount / totalSteps) * 100}%` }}
             transition={{ duration: 2, ease: "easeInOut" }}
           />
        </div>

        {/* Mobile Line */}
        <div className="absolute left-4 min-[375px]:left-6 top-0 bottom-0 w-[2px] bg-white/5 lg:hidden">
           <motion.div 
             className="absolute top-0 left-0 w-full bg-gradient-to-b from-purple-500 to-blue-500"
             initial={{ height: 0 }}
             animate={{ height: `${(progressCount / totalSteps) * 100}%` }}
           />
        </div>

        {/* Steps Container */}
        <div className="space-y-48 lg:space-y-32">
          {steps.map((step, index) => (
            <RoadmapStep 
              key={step.id}
              step={step}
              index={index}
              isExpanded={expandedStep === step.id}
              isCompleted={completedSteps.includes(step.id)}
              toggleComplete={toggleComplete}
              onExpand={() => handleManualExpand(step.id)}
              onEnter={() => onStepEnter(step.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface RoadmapStepProps {
  step: TimelineStep;
  index: number;
  isExpanded: boolean;
  isCompleted: boolean;
  toggleComplete: (id: number, e: React.MouseEvent) => void;
  onExpand: () => void;
  onEnter: () => void;
}

function RoadmapStep({ step, index, isExpanded, isCompleted, toggleComplete, onExpand, onEnter }: RoadmapStepProps) {
  const isEven = index % 2 === 0;

  return (
    <motion.div 
      className="relative flex items-center justify-center lg:justify-between w-full"
      onViewportEnter={onEnter}
      viewport={{ margin: "-20% 0px -60% 0px" }} // Triggers when the node is significantly in the upper half/center
    >
      {/* Desktop Staggering Spacer/Content */}
      <div className={`hidden lg:block w-[45%] ${isEven ? 'order-1' : 'order-3'}`}>
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, x: isEven ? 50 : -50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: isEven ? 50 : -50 }}
              className={`p-6 sm:p-10 glass rounded-[32px] sm:rounded-[40px] border-white/5 ${isEven ? 'text-right' : 'text-left'} shadow-2xl relative overflow-hidden group`}
            >
              <div className={`absolute top-0 ${isEven ? 'left-0' : 'right-0'} w-32 h-32 bg-blue-500/5 blur-[60px] rounded-full`} />
              <div className={`inline-flex items-center gap-3 px-5 py-2 rounded-full mb-8 ${isEven ? 'flex-row-reverse bg-purple-500/10 text-purple-400' : 'bg-blue-500/10 text-blue-400'} text-[10px] font-black uppercase tracking-widest border border-white/5`}>
                <Zap className="w-4 h-4 fill-current/20" />
                Phase {step.id}
              </div>
              <h4 className="text-3xl font-black text-white tracking-tighter mb-4 uppercase">{step.title}</h4>
              <p className="text-neutral-500 font-medium leading-relaxed mb-8">{step.description}</p>
              
              <div className={`flex items-center gap-4 ${isEven ? 'justify-end' : 'justify-start'}`}>
                {step.skills.slice(0, 3).map(skill => (
                  <span key={skill} className="text-[9px] font-black text-neutral-600 uppercase tracking-widest bg-white/3 px-3 py-1.5 rounded-lg border border-white/5">
                    {skill}
                  </span>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Central Node */}
      <div className="relative z-10 lg:order-2 flex flex-col items-center">
        <motion.button
          whileHover={{ scale: 1.2 }}
          whileTap={{ scale: 0.9 }}
          onClick={onExpand}
          className={`w-14 h-14 rounded-full border-4 flex items-center justify-center transition-all duration-700 relative ${
            isCompleted 
              ? "bg-emerald-500 border-emerald-500/30 text-white shadow-[0_0_30px_rgba(16,185,129,0.3)]" 
              : isExpanded
                ? "bg-blue-500 border-blue-500/30 text-white shadow-[0_0_30px_rgba(59,130,246,0.3)]"
                : "bg-neutral-900 border-white/5 text-neutral-500 hover:border-white/20 shadow-xl"
          }`}
        >
          {isCompleted ? <CheckCircle2 className="w-6 h-6" /> : <div className="text-xs font-black">{step.id}</div>}
          
          {/* Ring Glow for Active */}
          {isExpanded && !isCompleted && (
            <motion.div 
              layoutId="node-pulse"
              className="absolute -inset-4 border border-blue-500/20 rounded-full animate-ping"
            />
          )}
        </motion.button>
      </div>

      {/* Desktop Detail Column */}
      <div className={`hidden lg:block w-[45%] ${isEven ? 'order-3' : 'order-1'}`}>
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="space-y-6"
            >
              <div className="glass rounded-[40px] p-8 border border-white/5 shadow-2xl bg-black/40">
                <h5 className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.4em] mb-6 flex items-center gap-2">
                  <Anchor className="w-3.5 h-3.5 text-blue-500" />
                  Mission Deliverable
                </h5>
                <p className="text-white font-black text-lg sm:text-xl tracking-tight mb-8">{step.project}</p>
                
                <div className="flex items-center gap-4">
                  <button 
                    onClick={(e) => toggleComplete(step.id, e)}
                    className={`flex-1 py-3.5 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all ${
                      isCompleted 
                        ? "bg-neutral-900 text-emerald-500 border border-emerald-500/20" 
                        : "bg-white text-black shadow-2xl hover:scale-105"
                    }`}
                  >
                    {isCompleted ? "PHASE SECURED" : "INITIATE FORGE"}
                  </button>
                  <button className="w-12 h-12 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-center hover:bg-white/10 transition-colors">
                    <PlayCircle className="w-5 h-5 text-neutral-400" />
                  </button>
                </div>

                {step.resources && step.resources.length > 0 && (
                  <div className="mt-8 pt-8 border-t border-white/5 space-y-3">
                    {step.resources.map((res, i) => (
                      <a key={i} href={res.url} target="_blank" className="flex items-center justify-between p-4 rounded-2xl bg-white/3 border border-white/5 hover:border-blue-500/50 hover:bg-blue-500/5 transition-all group/r">
                        <div className="flex flex-col gap-0.5 text-left">
                          <span className="text-[8px] font-black text-blue-500 uppercase tracking-widest">{res.type}</span>
                          <span className="text-xs font-bold text-neutral-300 group-hover/r:text-white transition-colors">{res.title}</span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-neutral-700 group-hover/r:text-white transition-all transform group-hover/r:translate-x-1" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile View Card */}
      <div className="lg:hidden flex-1 ml-8 min-[375px]:ml-12">
        <div className={`p-4 sm:p-6 min-[375px]:p-8 glass rounded-[24px] sm:rounded-[36px] border border-white/5 transition-all ${isExpanded ? 'opacity-100' : 'opacity-40 grayscale'}`} onClick={onExpand}>
          <h4 className="text-lg sm:text-xl font-black text-white tracking-tighter mb-2">{step.title}</h4>
          <p className="text-[11px] sm:text-xs text-neutral-500 font-medium mb-4 sm:mb-6 line-clamp-2">{step.description}</p>
          
          <AnimatePresence>
            {isExpanded && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                className="overflow-hidden space-y-4 sm:space-y-6"
              >
                <div className="pt-4 sm:pt-6 border-t border-white/5">
                  <p className="text-[8px] sm:text-[9px] font-black text-blue-500 uppercase tracking-widest mb-2">Project</p>
                  <p className="text-xs sm:text-sm font-bold text-white mb-4 sm:mb-6">{step.project}</p>
                  <button 
                    onClick={(e) => toggleComplete(step.id, e)}
                    className={`w-full py-3 sm:py-3.5 rounded-xl sm:rounded-2xl font-black text-[9px] sm:text-[10px] uppercase tracking-widest ${isCompleted ? 'bg-emerald-500 text-white' : 'bg-white text-black'}`}
                  >
                    {isCompleted ? "Mark Incomplete" : "Start Learning"}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
