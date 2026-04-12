"use client";

import React, { useState, useEffect, useRef } from "react";
import { Search, FileText, ChevronRight, X, Command, CornerDownLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";

interface SearchResult {
  title: string;
  path: string;
  section: string;
  breadcrumb?: string;
}

export default function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut (CMD/CTRL + K)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setIsOpen((open) => !open);
      }

      if (isOpen) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % (results.length || 1));
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setSelectedIndex((prev) => (prev - 1 + (results.length || 1)) % (results.length || 1));
        }
        if (e.key === "Enter" && results.length > 0) {
          e.preventDefault();
          navigateTo(results[selectedIndex].path);
        }
        if (e.key === "Escape") {
          setIsOpen(false);
        }
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [isOpen, results, selectedIndex]);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const handleSearch = (q: string) => {
    setQuery(q);
    if (q.length < 2) {
      setResults([]);
      return;
    }

    const allData: SearchResult[] = [
      { title: "Arrays & Hashing", path: "dsa/notes/arrays-and-hashing", section: "DSA", breadcrumb: "DSA > Fundamentals" },
      { title: "Stack & Queues", path: "dsa/stack-queue/stack", section: "DSA", breadcrumb: "DSA > Collection" },
      { title: "URL Shortener", path: "system-design/url-shortener", section: "System Design", breadcrumb: "Systems > High Scale" },
      { title: "Instagram Feed", path: "system-design/real-world-systems/instagram-feed", section: "System Design", breadcrumb: "Systems > Real World" },
      { title: "Frontend Roadmap", path: "roadmaps/frontend", section: "Roadmaps", breadcrumb: "Roadmaps > Engineering" },
      { title: "Backend Roadmap", path: "roadmaps/backend", section: "Roadmaps", breadcrumb: "Roadmaps > Engineering" },
      { title: "JavaScript Notes", path: "languages/javascript-notes", section: "Languages", breadcrumb: "Languages > Web" },
      { title: "C++ Advanced", path: "languages/cpp/advanced", section: "Languages", breadcrumb: "Languages > Systems" }
    ];

    const filtered = allData.filter(item => 
      item.title.toLowerCase().includes(q.toLowerCase()) || 
      item.section.toLowerCase().includes(q.toLowerCase())
    );

    setResults(filtered);
    setSelectedIndex(0);
  };

  const navigateTo = (path: string) => {
    router.push(`/${path.replace(/\.md$/, '')}`);
    setIsOpen(false);
    setQuery("");
  };

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-3 px-4 py-2.5 bg-neutral-900 border border-neutral-800 rounded-xl text-neutral-500 hover:text-white hover:border-neutral-700 transition-all text-[13px] w-full group"
      >
        <Search className="w-4 h-4 text-neutral-600 group-hover:text-blue-500 transition-colors" />
        <span className="flex-1 text-left font-medium">Search the forge...</span>
        <div className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-neutral-800 text-[10px] font-bold border border-neutral-700 text-neutral-400">
           <Command className="w-2.5 h-2.5" /> K
        </div>
      </button>

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="absolute inset-0 bg-black/90 backdrop-blur-md"
            />
            
            <motion.div 
              initial={{ opacity: 0, scale: 0.98, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -10 }}
              className="relative w-full max-w-2xl bg-[#0d0d0d] border border-white/5 rounded-[28px] shadow-[0_30px_100px_rgba(0,0,0,0.8)] overflow-hidden"
            >
              <div className="flex items-center gap-4 p-5 py-6">
                <Search className="w-5 h-5 text-blue-500 ml-2" />
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="What are you looking for?"
                  value={query}
                  onChange={(e) => handleSearch(e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none text-lg text-white placeholder:text-neutral-700 font-medium tracking-tight"
                />
                <button 
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center w-8 h-8 hover:bg-white/5 rounded-full transition-colors mr-2"
                >
                  <X className="w-4 h-4 text-neutral-600" />
                </button>
              </div>

              <div className="max-h-[70vh] overflow-y-auto p-2 border-t border-white/5 custom-scrollbar bg-black/20">
                {results.length > 0 ? (
                  <div className="py-2 space-y-1">
                    {results.map((result, i) => (
                      <button
                        key={i}
                        onMouseEnter={() => setSelectedIndex(i)}
                        onClick={() => navigateTo(result.path)}
                        className={cn(
                          "w-full flex items-center justify-between p-3.5 px-5 rounded-2xl transition-all group",
                          i === selectedIndex ? "bg-white/5 shadow-inner" : "hover:bg-white/[0.02]"
                        )}
                      >
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center transition-all border",
                            i === selectedIndex ? "bg-blue-500/10 border-blue-500/30" : "bg-neutral-900 border-white/5"
                          )}>
                            <FileText className={cn("w-5 h-5", i === selectedIndex ? "text-blue-400" : "text-neutral-600")} />
                          </div>
                          <div className="text-left">
                            <div className={cn("text-sm font-bold tracking-tight", i === selectedIndex ? "text-white" : "text-neutral-300")}>{result.title}</div>
                            {result.breadcrumb && (
                              <div className="text-[10px] text-neutral-600 font-black uppercase tracking-[0.1em] mt-0.5">{result.breadcrumb}</div>
                            )}
                          </div>
                        </div>
                        {i === selectedIndex && (
                          <div className="flex items-center gap-2 text-[10px] font-black text-neutral-500 uppercase tracking-widest bg-white/5 px-3 py-1.5 rounded-lg border border-white/5">
                            Open <CornerDownLeft className="w-3 h-3" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                ) : query.length >= 2 ? (
                  <div className="py-24 text-center space-y-4">
                    <div className="w-16 h-16 rounded-full bg-neutral-900 border border-white/5 flex items-center justify-center mx-auto mb-6">
                      <Search className="w-6 h-6 text-neutral-700" />
                    </div>
                    <p className="text-neutral-500 font-bold italic">No intelligence found for "<span className="text-white">{query}</span>"</p>
                  </div>
                ) : (
                  <div className="p-4 py-8">
                    <div className="flex items-center gap-2 mb-6 ml-2">
                       <Zap className="w-3.5 h-3.5 text-blue-500 fill-blue-500/20" />
                       <h4 className="text-[10px] font-black text-neutral-600 uppercase tracking-[0.3em]">Direct Pathways</h4>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {[
                        { title: 'Frontend Mastery', section: 'Roadmaps', icon: 'M' },
                        { title: 'System Design Patterns', section: 'Architecture', icon: 'S' },
                        { title: 'DSA Intelligence', section: 'Algorithms', icon: 'A' },
                        { title: 'Arena Practice', section: 'Live', icon: 'L' }
                      ].map((tag, i) => (
                        <button 
                          key={tag.title}
                          onClick={() => handleSearch(tag.title)}
                          className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.02] border border-white/5 hover:border-blue-500/30 hover:bg-blue-500/[0.03] transition-all group"
                        >
                          <div className="flex items-center gap-4">
                             <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-white/5 flex items-center justify-center text-[10px] font-black group-hover:text-blue-500">{tag.icon}</div>
                             <div className="text-left">
                               <p className="text-[13px] font-bold text-neutral-400 group-hover:text-white transition-colors">{tag.title}</p>
                               <p className="text-[9px] font-black text-neutral-700 uppercase tracking-widest">{tag.section}</p>
                             </div>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-neutral-800 group-hover:text-white transition-all transform group-hover:translate-x-1" />
                        </button>
                      ))}
                    </div>
                    
                    <div className="mt-10 pt-6 border-t border-white/5 flex items-center justify-between px-2">
                       <p className="text-[10px] font-black text-neutral-700 uppercase tracking-widest">Interface Status: Optimal</p>
                       <div className="flex items-center gap-4">
                          <kbd className="p-1 px-2 rounded bg-neutral-900 border border-white/5 text-[9px] text-neutral-500 font-black tracking-widest">CMD + K</kbd>
                       </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function Zap(props: any) {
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
      <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
      <path d="M12 12v9" />
      <path d="m8 17 4 4 4-4" />
    </svg>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(" ");
}
