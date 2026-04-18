"use client";

import React from "react";
import { motion } from "framer-motion";
import { FileText, Scale, Gavel, AlertCircle } from "lucide-react";
import BackButton from "@/components/BackButton";

export default function TermsPage() {
  const lastUpdated = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

  return (
    <div className="w-full space-y-16 pb-20 max-w-4xl mx-auto px-4 sm:px-6">
      <div className="pt-8 sm:pt-12">
        <BackButton href="/" label="Home" />
      </div>
      <section className="space-y-6 text-center lg:text-left">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 glass rounded-full text-blue-500 font-black text-[10px] uppercase tracking-[0.4em] mb-4"
        >
          <Gavel className="w-3.5 h-3.5" />
          Legal Operating Matrix
        </motion.div>

        <h1 className="text-5xl lg:text-7xl font-black text-white tracking-tighter leading-none">
          Terms of <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-neutral-200 via-white to-neutral-500">
            Service.
          </span>
        </h1>

        <p className="text-lg text-neutral-500 font-medium leading-relaxed">
          Last Updated: {lastUpdated} • Version 2.5
        </p>
      </section>

      <div className="space-y-12 glass p-10 lg:p-16 rounded-[48px] border-white/5 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
          <Scale className="w-64 h-64 text-white" />
        </div>

        <section className="space-y-6 relative z-10">
          <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-4">
            <FileText className="w-6 h-6 text-blue-500" />
            1. Acceptance of Terms
          </h3>
          <p className="text-neutral-400 leading-relaxed font-medium">
            By accessing or using InterviewForge, you agree to be bound by these Terms of Service. If you do not agree to any part of these terms, you are prohibited from using the platform. These terms apply to all visitors, users, and others who access the service.
          </p>
        </section>

        <section className="space-y-6 relative z-10">
          <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-4">
            <AlertCircle className="w-6 h-6 text-purple-500" />
            2. Intellectual Property
          </h3>
          <p className="text-neutral-400 leading-relaxed font-medium">
            The InterviewForge platform, including its design, logos, patterns, roadmaps, and content, is the exclusive property of InterviewForge Dynamics. You may not reproduce, redistribute, or use our intellectual property for commercial purposes without explicit written consent.
          </p>
        </section>

        <section className="space-y-6 relative z-10">
          <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-4">
            <div className="w-6 h-6 rounded-full border-2 border-dashed border-neutral-700" />
            3. User Conduct
          </h3>
          <p className="text-neutral-400 leading-relaxed font-medium">
            You agree to use InterviewForge for lawful purposes related to technical education and career development. You are prohibited from attempting to disrupt the service, scrape content programmatically for unauthorized use, or impersonate other users.
          </p>
        </section>

        <section className="space-y-6 relative z-10">
          <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-4">
            <Scale className="w-6 h-6 text-emerald-500" />
            4. Limitation of Liability
          </h3>
          <p className="text-neutral-400 leading-relaxed font-medium">
            InterviewForge is provided on an "as-is" basis. While we strive for absolute accuracy in our technical modules, we do not guarantee that using the platform will result in specific interview outcomes. InterviewForge is not liable for any indirect, incidental, or consequential damages resulting from your use of the service.
          </p>
        </section>
      </div>

      <div className="p-8 glass rounded-3xl border-white/5 text-center">
        <p className="text-[10px] font-black text-neutral-600 uppercase tracking-widest leading-none mb-2">Governing Law</p>
        <p className="text-sm text-neutral-500 font-medium">These terms shall be governed by the laws of the matrix, without regard to conflict of law provisions.</p>
      </div>
    </div>
  );
}
