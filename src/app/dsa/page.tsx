import { getCurriculum, getAllContent } from "@/lib/content";
import Link from "next/link";
import { BookOpen, ChevronRight, FileText, Folder, Sparkles } from "lucide-react";
import CurriculumView from "@/components/CurriculumView";
import ModuleCard from "@/components/ModuleCard";
import BackButton from "@/components/BackButton";

export default function DSAIndex() {
  const curriculum = getCurriculum("dsa");
  const fallbackItems = getAllContent("dsa");

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="pt-8 sm:pt-12">
        <BackButton href="/" label="Home" />
      </div>
      <header className="py-12 sm:py-20 text-center relative overflow-hidden">
        {/* Decorative Background */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-blue-600/10 blur-[120px] rounded-full -z-10" />
        
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-bold uppercase tracking-wider mb-8">
          <Sparkles className="w-3 h-3" />
          The Ultimate Guide
        </div>
        
        <h1 className="text-3xl sm:text-5xl md:text-7xl font-extrabold text-white mb-6 tracking-tight">
          Master <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-emerald-400">DSA</span> for Interviews
        </h1>
        <p className="text-neutral-400 text-lg sm:text-xl max-w-3xl mx-auto leading-relaxed px-4">
          The most comprehensive, curriculum-driven collection of data structures and algorithms notes. 
          Structured to take you from foundational concepts to advanced problem-solving patterns.
        </p>
      </header>

      {curriculum ? (
        <CurriculumView curriculum={curriculum} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 pb-20">
          {fallbackItems.map((item, index) => (
            <ModuleCard 
              key={item.path}
              title={item.title}
              description={item.description || ""}
              count={item.type === 'directory' ? item.children?.length || 0 : 0}
              href={`/${item.path.replace(/\.md$/, '')}`}
              iconName={item.type === 'directory' ? "Folder" : "FileText"}
              color="bg-neutral-800"
              index={index}
            />
          ))}
        </div>
      )}
    </div>
  );
}

