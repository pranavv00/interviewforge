"use client";

import React from "react";
import { motion } from "framer-motion";
import { Info, Target, Users, ShieldCheck } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="space-y-24 pb-20">
      <section className="space-y-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 glass rounded-full text-blue-500 font-black text-[10px] uppercase tracking-[0.4em] mb-4"
        >
          <Info className="w-3.5 h-3.5" />
          The Mission Brief
        </motion.div>
        
        <h1 className="text-6xl lg:text-8xl font-black text-white tracking-tighter leading-none">
          Forging the <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-neutral-200 via-white to-neutral-500">
            Next Generation.
          </span>
        </h1>
        
        <p className="text-xl text-neutral-500 font-medium max-w-3xl leading-relaxed">
          InterviewForge was born out of a simple, painful truth: traditional technical interview prep is fragmented, outdated, and needlessly stressful. We build the "Command Center" for engineers who want more than just LeetCode patterns—they want mastery.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {[
          {
            title: "Structured Victory",
            desc: "We don't just dump problems. We build mental models. Our curricula are designed to help you recognize patterns instantly, from DP to System Design.",
            icon: <Target className="w-8 h-8 text-blue-500" />
          },
          {
            title: "Cracked Discipline",
            desc: "Software engineering is a craft. We treat it like one. No shortcuts, no fluff. Just pure, high-signal intelligence for serious candidates.",
            icon: <ShieldCheck className="w-8 h-8 text-purple-500" />
          },
          {
            title: "Global Community",
            desc: "Join thousands of engineers who have successfully forged their careers at companies like Google, Meta, and OpenAI using our matrix.",
            icon: <Users className="w-8 h-8 text-emerald-500" />
          }
        ].map((item, i) => (
          <motion.div
            key={item.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="p-10 glass rounded-[32px] border-white/5 space-y-6"
          >
            <div className="w-16 h-16 rounded-3xl bg-white/5 flex items-center justify-center">
              {item.icon}
            </div>
            <h3 className="text-2xl font-black text-white tracking-tight">{item.title}</h3>
            <p className="text-neutral-500 leading-relaxed font-medium">{item.desc}</p>
          </motion.div>
        ))}
      </div>

      <section className="p-16 glass rounded-[40px] border-white/5 relative overflow-hidden text-center">
        <div className="absolute inset-0 bg-blue-600/5 blur-3xl rounded-full translate-y-1/2" />
        <h4 className="text-3xl font-black text-white tracking-tighter mb-6 underline decoration-blue-500 decoration-4 underline-offset-8">Our Philosophy</h4>
        <p className="text-xl text-neutral-400 font-medium max-w-2xl mx-auto leading-relaxed italic">
          &quot;The difference between a mid-level engineer and a lead is not just the code they write, but the systems they understand. We forget the boring stuff and forge the fundamental.&quot;
        </p>
      </section>
    </div>
  );
}
