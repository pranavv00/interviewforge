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
    if (fs.existsSync(path.join(process.cwd(), p)) && !fs.statSync(path.join(process.cwd(), p)).isDirectory()) {
      filePath = p;
      break;
    }
  }

  if (!filePath) {
    if (fs.existsSync(path.join(process.cwd(), basePath)) && fs.statSync(path.join(process.cwd(), basePath)).isDirectory()) {
      const items = fs.readdirSync(path.join(process.cwd(), basePath)).filter(f => !f.startsWith('.'));
      return (
        <div className="space-y-12">
          <Breadcrumbs slug={slug} section="roadmaps" />
          <div className="mb-12 text-center max-w-2xl mx-auto">
            <h1 className="text-6xl font-black text-white tracking-tighter capitalize mb-4">
              Career Roadmaps
            </h1>
            <p className="text-xl text-neutral-500 font-medium">Select a path to begin your transformation from Apprentice to Cracked.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
        <Breadcrumbs slug={slug} section="roadmaps" />
        
        <header className="relative flex flex-col md:flex-row items-end justify-between gap-12 mb-24 mt-12">
          <div className="max-w-3xl space-y-8">
            <div className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-black uppercase tracking-[0.2em] shadow-xl">
              <Target className="w-4 h-4" />
              <span>Career Roadmap</span>
            </div>
            <h1 className="text-7xl md:text-8xl font-black text-white tracking-tighter leading-[0.8] mb-8">
              {title.toUpperCase()}
            </h1>
            <p className="text-xl text-neutral-500 leading-relaxed font-medium max-w-xl">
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
          <div className="bg-[#050505] rounded-[48px] p-12 border border-neutral-900 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-600/5 blur-[100px] rounded-full -z-10" />
            <MarkdownRenderer content={data.content} />
          </div>
        )}
      </div>
    </div>
  );
}

function Breadcrumbs({ slug, section }: { slug: string[], section: string }) {
  return (
    <nav className="flex items-center gap-3 text-[10px] text-neutral-600 font-black uppercase tracking-[0.2em] mb-12 overflow-x-auto whitespace-nowrap pb-2">
      <Link href="/" className="hover:text-blue-500 transition-colors">HOME</Link>
      <ChevronRight className="w-3 h-3 opacity-30" />
      <Link href={`/${section}`} className="hover:text-blue-500 transition-colors">{section}</Link>
      {slug.map((part, i) => (
        <React.Fragment key={part}>
          <ChevronRight className="w-3 h-3 opacity-30" />
          <Link 
            href={`/${section}/${slug.slice(0, i + 1).join('/')}`} 
            className={cn(
              "hover:text-blue-500 transition-colors",
              i === slug.length - 1 ? "text-neutral-400" : ""
            )}
          >
            {part.replace(/-/g, ' ')}
          </Link>
        </React.Fragment>
      ))}
    </nav>
  );
}

function ProjectCard({ item, basePath }: { item: string, basePath: string }) {
  const name = item.replace(/\.md$/, '').replace(/-/g, ' ');
  const href = `/${basePath}/${item.replace(/\.md$/, '')}`;

  return (
    <Link 
      href={href}
      className="surface-card p-12 hover:border-purple-500/30 transition-all group relative overflow-hidden shadow-sm hover:shadow-2xl"
    >
      <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-all duration-700">
        <Map className="w-32 h-32" />
      </div>
      <div className="relative z-10">
        <div className="w-14 h-14 rounded-2xl bg-purple-500/10 text-purple-500 flex items-center justify-center mb-10 group-hover:scale-110 group-hover:rotate-6 transition-all duration-500 shadow-xl shadow-purple-500/5">
          <Map className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <p className="text-[10px] font-black text-purple-400 uppercase tracking-widest opacity-60">Path Selection</p>
          <h3 className="text-3xl font-black text-white tracking-tighter capitalize group-hover:text-purple-400 transition-colors">{name}</h3>
        </div>
        <p className="text-sm text-neutral-500 mt-6 leading-relaxed max-w-[200px]">Begin your curriculum exploration in this domain.</p>
      </div>
    </Link>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
