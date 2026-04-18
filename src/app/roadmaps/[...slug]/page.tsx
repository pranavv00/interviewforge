import { Metadata } from "next";
import { notFound } from "next/navigation";
import path from "path";
import fs from "fs";
import { getFileContent, getAllContent, getRoadmapSteps } from "@/lib/content";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import RoadmapJourney from "@/components/RoadmapJourney";
import { ChevronRight, Home, Calendar, Clock, Map, Sparkles, ArrowRight, Target } from "lucide-react";
import Link from "next/link";
import React from 'react';
import BackButton from "@/components/BackButton";
import Breadcrumbs from "@/components/Breadcrumbs";

interface PageProps {
  params: {
    slug: string[];
  };
}

export async function generateStaticParams() {
  const items = getAllContent("roadmaps");
  const slugs: { slug: string[] }[] = [];

  const flatten = (nodes: any[], parentSlug: string[] = []) => {
    nodes.forEach(node => {
      const currentSlug = [...parentSlug, node.slug];
      slugs.push({ slug: currentSlug });
      if (node.children) {
        flatten(node.children, currentSlug);
      }
    });
  };

  flatten(items);
  return slugs;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }): Promise<Metadata> {
  const { slug } = await params;
  const basePath = path.join("roadmaps", ...slug);
  const possiblePaths = [
    basePath + ".md",
    path.join(basePath, "README.md"),
    path.join(basePath, "index.md")
  ];

  let data = null;
  for (const p of possiblePaths) {
    data = getFileContent(p);
    if (data) break;
  }

  const title = data?.meta.title || slug[slug.length - 1].replace(/-/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  
  return {
    title: `${title} | Career Roadmap`,
    description: data?.meta.description || `Follow the structured path to master ${title}.`,
  };
}

export default async function RoadmapPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const roadmapId = slug.join("/");
  const basePath = path.join("roadmaps", ...slug);
  
  let filePath = "";
  const possiblePaths = [
    basePath + ".md",
    path.join(basePath, "README.md"),
    path.join(basePath, "index.md")
  ];

  for (const p of possiblePaths) {
    const fullP = path.resolve(process.cwd(), p);
    if (fs.existsSync(fullP) && !fs.statSync(fullP).isDirectory()) {
      filePath = p;
      break;
    }
  }

  if (!filePath) {
    if (fs.existsSync(path.join(process.cwd(), basePath)) && fs.statSync(path.join(process.cwd(), basePath)).isDirectory()) {
      const items = fs.readdirSync(path.join(process.cwd(), basePath)).filter(f => !f.startsWith('.'));
      return (
        <div className="max-w-7xl mx-auto space-y-12 px-4 sm:px-6 lg:px-8">
          <Breadcrumbs slug={slug} section="roadmaps" />
          <div className="mb-8 sm:mb-12 text-center max-w-2xl mx-auto">
            <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tighter capitalize mb-4">
              Career Roadmaps
            </h1>
            <p className="text-lg sm:text-xl text-neutral-500 font-medium px-4">Select a path to begin your transformation from Apprentice to Cracked.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 px-4 sm:px-0">
            {items.map(item => (
              <ProjectCard key={item} item={item} basePath={basePath} />
            ))}
          </div>
        </div>
      );
    }
    return notFound();
  }

  const data = getFileContent(filePath);
  if (!data) return notFound();

  const roadmapSteps = getRoadmapSteps(filePath);
  const title = data.meta.title || slug[slug.length - 1].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return (
    <div className="min-h-screen pb-32">
      <div className="max-w-7xl mx-auto px-6 md:px-12 space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-4">
          <Breadcrumbs slug={slug} section="roadmaps" className="mb-0" />
          <BackButton />
        </div>
        
        <header className="relative flex flex-col items-start justify-between gap-8 mb-16 sm:mb-24 mt-8 sm:mt-12">
          <div className="max-w-3xl space-y-6 sm:space-y-8">
            <div className="inline-flex items-center gap-3 px-4 py-1.5 sm:px-5 sm:py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] shadow-xl">
              <Target className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Career Roadmap</span>
            </div>
            <h1 className="text-4xl sm:text-6xl md:text-8xl font-black text-white tracking-tighter leading-[1] mb-6 sm:mb-8">
              {title.toUpperCase()}
            </h1>
            <p className="text-base sm:text-lg md:text-xl text-neutral-500 leading-relaxed font-medium max-w-xl">
              {data.meta.description || "The definitive structural guide to mastering this domain."}
            </p>
          </div>
          
          <div className="hidden lg:flex items-center gap-4 text-white/5 group overflow-hidden pointer-events-none">
            <h2 className="text-[140px] font-black tracking-tighter translate-y-12 group-hover:translate-y-0 transition-transform duration-1000 uppercase">PATH</h2>
          </div>
        </header>

        {roadmapSteps.length > 0 ? (
          <RoadmapJourney roadmapId={roadmapId} steps={roadmapSteps} />
        ) : (
          <div className="bg-[#050505] rounded-[32px] sm:rounded-[48px] p-6 sm:p-12 border border-neutral-900 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/5 blur-[100px] rounded-full -z-10" />
            <MarkdownRenderer content={data.content} />
          </div>
        )}
      </div>
    </div>
  );
}



function ProjectCard({ item, basePath }: { item: string, basePath: string }) {
  const name = item.replace(/\.md$/, '').replace(/-/g, ' ');
  const href = `/${basePath}/${item.replace(/\.md$/, '')}`;

  return (
    <Link 
      href={href}
      className="surface-card p-8 sm:p-12 hover:border-purple-500/30 transition-all group relative overflow-hidden shadow-sm hover:shadow-2xl"
    >
      <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-all duration-700">
        <Map className="w-32 h-32" />
      </div>
      <div className="relative z-10">
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-purple-500/10 text-purple-500 flex items-center justify-center mb-8 sm:mb-10 group-hover:scale-110 group-hover:rotate-6 transition-all duration-500 shadow-xl shadow-purple-500/5">
          <Map className="w-6 h-6 sm:w-7 sm:h-7" />
        </div>
        <div className="space-y-2">
          <p className="text-[9px] sm:text-[10px] font-black text-purple-400 uppercase tracking-widest opacity-60">Path Selection</p>
          <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tighter capitalize group-hover:text-purple-400 transition-colors">{name}</h3>
        </div>
        <p className="text-xs sm:text-sm text-neutral-500 mt-4 sm:mt-6 leading-relaxed max-w-[200px]">Begin your curriculum exploration in this domain.</p>
      </div>
    </Link>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
