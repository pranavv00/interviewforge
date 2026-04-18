"use client";

import React from "react";
import Link from "next/link";
import { Mail, Shield, FileText, Info, Globe } from "lucide-react";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative mt-40 border-t border-white/5 pt-20 pb-10 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-t from-blue-600/5 via-transparent to-transparent pointer-events-none" />

      <div className="max-w-7xl mx-auto px-6 lg:px-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12 relative z-10">
        <div className="sm:col-span-2 space-y-6">
          <Link href="/" className="inline-block group">
            <h2 className="text-xl sm:text-2xl font-bold font-[family-name:var(--font-silkscreen)] tracking-tighter">
              <span className="text-white">Interview</span>
              <span className="text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 via-orange-400 to-orange-600">Forge</span>
            </h2>
          </Link>
          <p className="text-neutral-500 font-medium max-w-sm leading-relaxed text-sm sm:text-base">
            The most structured path to technical mastery. From Noob to Cracked Techie. High-performance preparation for high-stakes interviews.
          </p>
          <div className="flex gap-6">
            <a href="https://github.com/pranavv00" target="_blank" rel="noopener noreferrer" className="text-neutral-600 hover:text-white transition-colors">
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3-.405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12z" />
              </svg>
            </a>
            <a href="https://x.com/pranvv27" target="_blank" rel="noopener noreferrer" className="text-neutral-600 hover:text-white transition-colors">
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" xmlns="http://www.w3.org/2000/svg">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
          </div>
        </div>

        <div className="space-y-6">
          <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-neutral-600">Navigation</h3>
          <ul className="space-y-3 sm:space-y-4">
            <li><Link href="/roadmaps" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors">Roadmaps</Link></li>
            <li><Link href="/dsa" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors">DSA Patterns</Link></li>
            <li><Link href="/guides" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors">Intelligence Repo</Link></li>
            <li><Link href="/about" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors">About Us</Link></li>
          </ul>
        </div>

        <div className="space-y-6">
          <h3 className="text-[10px] font-black uppercase tracking-[0.4em] text-neutral-600">Compliance</h3>
          <ul className="space-y-3 sm:space-y-4">
            <li><Link href="/privacy" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors flex items-center gap-2 italic uppercase"><Shield className="w-3 h-3" /> Privacy Policy</Link></li>
            <li><Link href="/terms" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors flex items-center gap-2 italic uppercase"><FileText className="w-3 h-3" /> Terms of Service</Link></li>
            <li><Link href="/contact" className="text-sm font-medium text-neutral-400 hover:text-white transition-colors flex items-center gap-2 italic uppercase"><Mail className="w-3 h-3" /> Contact Mastery</Link></li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 lg:px-12 mt-16 sm:mt-20 pt-10 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-6 relative z-10 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-neutral-700">
        <p>© {currentYear} InterviewForge Dynamics. All rights reserved.</p>
        <div className="flex items-center gap-2">
          <Globe className="w-3 h-3 animate-pulse" />
          <span>Global Latency: 14ms</span>
        </div>
      </div>
    </footer>
  );
}
