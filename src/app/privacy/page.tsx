"use client";

import React from "react";
import { motion } from "framer-motion";
import { Shield, Eye, Lock, FileJson } from "lucide-react";
import BackButton from "@/components/BackButton";

export default function PrivacyPage() {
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
          <Shield className="w-3.5 h-3.5" />
          Data Protection Protocol
        </motion.div>

        <h1 className="text-5xl lg:text-7xl font-black text-white tracking-tighter leading-none">
          Privacy <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-neutral-200 via-white to-neutral-500">
            Policy.
          </span>
        </h1>

        <p className="text-lg text-neutral-500 font-medium leading-relaxed">
          Last Updated: {lastUpdated} • Version 2.5
        </p>
      </section>

      <div className="space-y-12 glass p-10 lg:p-16 rounded-[48px] border-white/5 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
          <FileJson className="w-64 h-64 text-white" />
        </div>

        <section className="space-y-6 relative z-10">
          <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-4">
            <Eye className="w-6 h-6 text-blue-500" />
            1. Information Collection
          </h3>
          <p className="text-neutral-400 leading-relaxed font-medium">
            InterviewForge collects minimal data necessary to provide a high-performance learning experience. This includes account information (if applicable), progress tracking, and technical logs (IP address, browser type) used for security and performance optimization. We do not sell your personal data to third parties.
          </p>
        </section>

        <section className="space-y-6 relative z-10">
          <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-4">
            <Lock className="w-6 h-6 text-purple-500" />
            2. Data Security
          </h3>
          <p className="text-neutral-400 leading-relaxed font-medium">
            We employ industry-standard encryption and security protocols to protect your information. Your learning data is stored in secure, distributed environments. While we strive for absolute security, no method of transmission over the internet is 100% secure; however, we minimize risk through strict internal audits.
          </p>
        </section>

        <section className="space-y-6 relative z-10">
          <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-4">
            <Shield className="w-6 h-6 text-emerald-500" />
            3. AdSense & Third-Party Services
          </h3>
          <p className="text-neutral-400 leading-relaxed font-medium">
            InterviewForge uses Google AdSense and other third-party services to serve advertisements and analyze traffic. These services may use cookies and similar technologies to collect data about your interactions. You can manage your cookie preferences through your browser settings at any time.
          </p>
        </section>

        <section className="space-y-6 relative z-10">
          <h3 className="text-2xl font-black text-white tracking-tight flex items-center gap-4">
            <div className="w-6 h-6 rounded-full border-2 border-dashed border-neutral-700" />
            4. User Rights
          </h3>
          <p className="text-neutral-400 leading-relaxed font-medium">
            You have the right to access, update, or request deletion of your personal data. For any inquiries regarding your privacy or data usage, please contact the forge team at <span className="text-white underline">gawandepranav27@gmail.com</span>.
          </p>
        </section>
      </div>

      <div className="p-8 glass rounded-3xl border-white/5 text-center">
        <p className="text-[10px] font-black text-neutral-600 uppercase tracking-widest leading-none mb-2">Notice of Consent</p>
        <p className="text-sm text-neutral-500 font-medium">By using InterviewForge, you acknowledge and agree to the terms outlined in this protocol.</p>
      </div>
    </div>
  );
}
