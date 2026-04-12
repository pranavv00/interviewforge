"use client";

import React from "react";
import { motion } from "framer-motion";
import { Mail, MessageSquare, Send, Globe, MapPin } from "lucide-react";

export default function ContactPage() {
  return (
    <div className="space-y-24 pb-20">
      <section className="space-y-8">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 glass rounded-full text-blue-500 font-black text-[10px] uppercase tracking-[0.4em] mb-4"
        >
          <Mail className="w-3.5 h-3.5" />
          Signal Transceiver
        </motion.div>
        
        <h1 className="text-6xl lg:text-8xl font-black text-white tracking-tighter leading-none">
          Get in <br />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-neutral-200 via-white to-neutral-500">
            Contact.
          </span>
        </h1>
        
        <p className="text-xl text-neutral-500 font-medium max-w-2xl leading-relaxed">
          Need support, have a module request, or want to discuss enterprise licensing? Reach out through the forge channels below.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        {/* Contact Form Placeholder / Info */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="p-12 glass rounded-[40px] border-white/5 space-y-10 flex flex-col justify-between"
        >
          <div className="space-y-8">
            <h3 className="text-3xl font-black text-white tracking-tighter italic">Direct Line</h3>
            <div className="space-y-6">
              <a href="mailto:gawandepranav27@gmail.com" className="flex items-center gap-6 group">
                <div className="w-14 h-14 rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500 group-hover:bg-blue-500 group-hover:text-white transition-all duration-500 shadow-xl">
                  <Mail className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-neutral-600 uppercase tracking-widest leading-none mb-1.5">Primary Email</p>
                  <p className="text-lg font-bold text-white group-hover:text-blue-400 transition-colors">gawandepranav27@gmail.com</p>
                </div>
              </a>

              <div className="flex items-center gap-6 group cursor-default">
                <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-neutral-400">
                  <MessageSquare className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-neutral-600 uppercase tracking-widest leading-none mb-1.5">Support Response</p>
                  <p className="text-lg font-bold text-white italic">&lt; 24h Matrix Latency</p>
                </div>
              </div>

              <div className="flex items-center gap-6 group cursor-default">
                <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center text-neutral-400">
                  <Globe className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-neutral-600 uppercase tracking-widest leading-none mb-1.5">Global HQ</p>
                  <p className="text-lg font-bold text-white italic">Distributed Mesh Network (Remote-First)</p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-6 glass rounded-2xl border-white/5 bg-blue-500/[0.02]">
            <p className="text-[11px] font-black text-blue-500 uppercase tracking-[0.2em] mb-2">AdSense Compliance Note</p>
            <p className="text-xs text-neutral-500 leading-relaxed italic">InterviewForge is a high-transparency platform. We respond to all valid legal and engineering inquiries within one business day.</p>
          </div>
        </motion.div>

        {/* Visual / Branding Card */}
        <motion.div 
           initial={{ opacity: 0, x: 20 }}
           animate={{ opacity: 1, x: 0 }}
           className="relative h-full min-h-[500px] rounded-[48px] overflow-hidden group shadow-2xl"
        >
          <div className="absolute inset-0  opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-transparent to-purple-600/20" />
          <div className="absolute inset-0 flex flex-col items-center justify-center p-12 text-center space-y-8 z-10">
             <div className="w-24 h-24 rounded-full glass flex items-center justify-center text-blue-500 animate-pulse shadow-[0_0_50px_rgba(59,130,246,0.2)]">
                <Send className="w-10 h-10 -rotate-12" />
             </div>
             <h4 className="text-4xl font-black text-white tracking-tighter leading-tight italic">Initiate High-Signal Communication.</h4>
             <p className="text-neutral-400 font-medium leading-relaxed">Our neural link is always active. Send your module requests or feedback directly to the core forge team.</p>
          </div>
          <div className="absolute bottom-0 left-0 w-full p-12 z-10">
             <div className="text-[10px] font-black uppercase tracking-[0.5em] text-neutral-600 flex items-center gap-3">
                <Activity className="w-4 h-4" /> System Uptime: 99.999%
             </div>
          </div>
        </motion.div>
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
