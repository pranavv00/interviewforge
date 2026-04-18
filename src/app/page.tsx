import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Code2,
  Layers,
  Zap,
  Map,
  ShieldCheck,
  Target,
  Sparkles,
  ChevronRight,
  Activity,
  BarChart3,
  Search
} from "lucide-react";
import * as motion from "framer-motion/client";
import Logo from "@/components/Logo";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white selection:bg-blue-500/30 font-sans">
      {/* Dynamic Background Layer */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0  opacity-20" />
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 blur-[120px] rounded-full opacity-50" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600/10 blur-[120px] rounded-full opacity-50" />
      </div>

      <main className="relative z-10">
        {/* Navigation / Header */}
        <nav className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-10 flex justify-between items-center bg-transparent backdrop-blur-sm fixed top-0 left-0 right-0 z-50">
          <Logo />

          <div className="flex items-center gap-4 sm:gap-10">
            <Link href="/about" className="text-[10px] font-black uppercase tracking-[0.2em] sm:tracking-[0.4em] text-neutral-500 hover:text-white transition-colors">Manifesto</Link>
            <Link href="/roadmaps" className="px-4 sm:px-6 py-2 sm:py-2.5 glass rounded-full text-[10px] font-black uppercase tracking-[0.2em] sm:tracking-[0.4em] hover:border-blue-500/50 transition-all border-white/5 shadow-2xl bg-white/5 border border-white/10">Enter Forge</Link>
          </div>
        </nav>

        {/* Hero Section: The "Value Clarity" Overhaul */}
        <section className="w-full pt-36 pb-24 text-center relative flex flex-col items-center">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col items-center"
            >
              <div className="inline-flex items-center gap-2 px-5 py-1.5 glass rounded-full text-blue-500 font-black text-[10px] uppercase tracking-[0.5em] mb-14 border-white/10 shadow-2xl animate-pulse">
                <Sparkles className="w-3.5 h-3.5 fill-blue-500/20" />
                No Login. No BS.
              </div>

              <h1 className="text-4xl sm:text-6xl md:text-8xl font-black tracking-tight leading-[0.95] sm:leading-[0.9] mb-8 sm:mb-10 max-w-5xl px-4 sm:px-0 mx-auto">
                Crack Tech Interviews. <br className="hidden sm:block" />
                <span className="text-transparent bg-clip-text bg-gradient-to-b from-neutral-200 via-white to-neutral-500 italic pr-2">
                  Or Stay Stuck
                </span> <br className="hidden sm:block" />
                Watching Tutorials.
              </h1>

              <p className="text-lg md:text-xl md:text-2xl text-neutral-400 font-medium max-w-2xl mb-16 leading-relaxed italic mx-auto">
                Structured prep. No fluff. No 100-tab chaos. From Noob to <span className="text-blue-500 font-black">Cracked Techie</span> in half the time.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8 mb-24">
                <Link
                  href="/roadmaps"
                  className="w-full sm:w-auto text-center group relative px-8 sm:px-10 py-4 sm:py-5 bg-white text-black rounded-2xl font-black text-xs uppercase tracking-[0.3em] overflow-hidden hover:scale-105 transition-all shadow-[0_0_60px_rgba(255,255,255,0.2)]"
                >
                  <span className="relative z-10 flex items-center justify-center gap-3">
                    Start Preparing Now <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </span>
                </Link>
                <Link
                  href="/about"
                  className="w-full sm:w-auto text-center px-8 sm:px-10 py-4 sm:py-5 glass rounded-2xl font-black text-xs uppercase tracking-[0.3em] text-neutral-400 hover:text-white hover:border-white/20 transition-all border border-white/5"
                >
                  See How It Works
                </Link>
              </div>
            </motion.div>
          </div>

          {/* Background Glow Behind Headline */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-4xl h-[500px] bg-blue-600/5 blur-[180px] -z-10 opacity-40 pointer-events-none" />
        </section>

        {/* "The Problem" Section */}
        <section className="w-full py-24 border-t border-white/5 relative overflow-hidden">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="absolute inset-0  opacity-5 pointer-events-none" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-32 items-center relative z-10">
              <div className="space-y-10">
                <h2 className="text-3xl sm:text-5xl md:text-7xl font-black tracking-tighter leading-tight sm:leading-none">
                  Because most prep <br className="hidden sm:block" />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-600 to-orange-600 italic">platforms are a mess.</span>
                </h2>
                <ul className="space-y-8">
                  {[
                    { icon: "✕", text: "100+ random resources with zero cohesion.", color: "text-red-500" },
                    { icon: "✕", text: "Infinite scrolling mindset, zero actual retention.", color: "text-orange-500" },
                    { icon: "✕", text: "Vague roadmaps that lead to tutorial hell.", color: "text-amber-500" }
                  ].map((item, i) => (
                    <motion.li
                      key={i}
                      initial={{ opacity: 0, x: -20 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="flex items-start gap-4 sm:gap-6 text-neutral-400 font-bold text-lg sm:text-xl leading-snug"
                    >
                      <div className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-white/5 border border-white/5 flex items-center justify-center ${item.color} flex-shrink-0 text-[10px] sm:text-sm font-black mt-0.5 shadow-xl`}>
                        {item.icon}
                      </div>
                      {item.text}
                    </motion.li>
                  ))}
                </ul>
                <div className="pt-8">
                  <p className="text-xl sm:text-3xl font-black text-white italic underline decoration-blue-500 decoration-[6px] underline-offset-[12px] decoration-double">
                    We fixed the matrix.
                  </p>
                </div>
              </div>

              <div className="relative">
                <div className="absolute inset-0 bg-blue-600/20 blur-[120px] opacity-10" />
                <div className="p-6 sm:p-12 glass rounded-[40px] sm:rounded-[60px] border-white/10 shadow-3xl relative z-10 space-y-6 sm:space-y-10 overflow-hidden group">
                  <div className="flex items-center gap-6 p-5 bg-white/5 rounded-3xl border border-white/5 lg:translate-x-12 lg:group-hover:translate-x-0 transition-transform duration-1000">
                    <Search className="w-6 h-6 text-blue-500" />
                    <div className="h-2 flex-1 bg-neutral-800 rounded-full" />
                  </div>
                  <div className="flex items-center gap-6 p-6 bg-blue-500/10 rounded-3xl border border-blue-500/30 lg:-translate-x-10 lg:group-hover:translate-x-0 transition-transform duration-1000 delay-100">
                    <Zap className="w-6 h-6 text-blue-400 fill-blue-400/20" />
                    <div className="text-left">
                      <p className="text-[11px] font-black text-blue-400 uppercase tracking-[0.4em] leading-none mb-2">Efficiency Engine</p>
                      <p className="text-base sm:text-lg font-bold text-white tracking-tight">Active Pattern Recognition Layer</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 p-5 bg-white/5 rounded-3xl border border-white/5 lg:translate-x-20 lg:group-hover:translate-x-0 transition-transform duration-1000 delay-200">
                    <Map className="w-6 h-6 text-purple-500" />
                    <div className="h-2 flex-1 bg-neutral-800 rounded-full" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Cards Section */}
        <section className="w-full py-24">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-28">
              <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.8em] mb-6">Capabilities</p>
              <h3 className="text-3xl sm:text-5xl md:text-7xl font-black tracking-tighter leading-[1.1] max-w-4xl mx-auto px-4 sm:px-0">
                Everything you need. <br className="hidden sm:block" />
                <span className="text-neutral-500 italic pr-2">In one</span> command center.
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {[
                {
                  title: "Structured Learning",
                  desc: "No random links. Just rigorous, step-by-step roadmaps from foundations to senior engineering architecture.",
                  icon: Layers,
                  color: "blue"
                },
                {
                  title: "Mastery Tracking",
                  desc: "System-wide mastery indexing. We don't just track time; we track the depth of your technical understanding across all modules.",
                  icon: BarChart3,
                  color: "purple",
                  heatmap: true
                },
                {
                  title: "Interview Strategy",
                  desc: "Only what actually gets asked. High-signal content curated for the world's most competitive technical roles.",
                  icon: Target,
                  color: "emerald"
                }
              ].map((feature, i) => (
                <motion.div
                  key={i}
                  whileHover={{ y: -15 }}
                  className="p-8 sm:p-12 glass rounded-[32px] sm:rounded-[50px] border-white/5 text-left group hover:border-white/20 transition-all duration-700 relative overflow-hidden"
                >
                  <div className={`w-20 h-20 rounded-[30px] bg-${feature.color}-500/10 flex items-center justify-center text-${feature.color}-500 mb-10 group-hover:bg-${feature.color}-500 group-hover:text-white transition-all duration-700 shadow-2xl`}>
                    <feature.icon className="w-10 h-10" />
                  </div>
                  <h4 className="text-3xl font-black mb-6 tracking-tight text-white group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-neutral-500 transition-all">{feature.title}</h4>
                  <p className="text-neutral-500 font-medium leading-relaxed text-lg mb-8">{feature.desc}</p>

                  {feature.heatmap && (
                    <div className="mt-8 flex gap-1.5 p-4 bg-white/5 rounded-2xl border border-white/5">
                      {[...Array(14)].map((_, j) => (
                        <div key={j} className={`w-3.5 h-3.5 rounded-sm ${j % 4 === 0 ? 'bg-purple-500/50 animate-pulse' : 'bg-neutral-800'}`} />
                      ))}
                    </div>
                  )}

                  <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/5 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Bottom Banner */}
        <section className="w-full py-20 mb-20">
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative p-10 sm:p-20 lg:p-32 glass rounded-[40px] sm:rounded-[80px] border-white/10 overflow-hidden group text-center shadow-[0_50px_100px_rgba(0,0,0,0.8)]">
              <div className="absolute inset-0  opacity-10" />
              <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-transparent to-purple-600/20" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-blue-600/10 blur-[200px] pointer-events-none" />

              <div className="relative z-10 flex flex-col items-center">
                <h2 className="text-3xl sm:text-6xl lg:text-8xl font-black tracking-tighter mb-8 sm:mb-12 leading-[1.1] sm:leading-[0.9] italic px-4">Enough scrolling. <br className="hidden sm:block" /> <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">Start forging.</span></h2>
                <Link
                  href="/roadmaps"
                  className="w-full sm:w-auto px-8 sm:px-14 py-4 sm:py-6 bg-white text-black rounded-3xl font-black text-lg sm:text-xl uppercase tracking-[0.2em] hover:scale-105 transition-all shadow-white/30 shadow-3xl active:scale-95"
                >
                  Start Preparing Now
                </Link>
                <p className="mt-12 text-[10px] font-black text-neutral-600 uppercase tracking-[1em] animate-pulse">Zero cost. Lifetime Mastery. No BS.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Minimal Footer Signature */}
        <footer className="max-w-7xl mx-auto px-6 py-12 text-center border-t border-white/5 opacity-50">
          <p className="text-[10px] font-black text-neutral-700 uppercase tracking-[0.5em]">2026 INTERVIEWFORGE DYNAMICS • THE RED PILL PROTOCOL</p>
        </footer>
      </main>
    </div>
  );
}
