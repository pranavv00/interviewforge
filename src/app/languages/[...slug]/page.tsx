import { Metadata } from "next";
import { notFound } from "next/navigation";
import path from "path";
import fs from "fs";
import { getFileContent, getAllContent } from "@/lib/content";
import ModuleView from "@/components/ModuleView";
import { ChevronRight, ArrowRight } from "lucide-react";
import Link from "next/link";
import React from 'react';

interface PageProps {
  params: {
    slug: string[];
  };
}

export async function generateStaticParams() {
  const items = getAllContent("languages");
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
  const basePath = path.join("languages", ...slug);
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
    title: `${title} | Language Mastery`,
    description: data?.meta.description || `Master ${title} for technical interviews with structured notes.`,
  };
}

export default async function LanguageTopicPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const basePath = path.join("languages", ...slug);
  const fullPath = path.join(process.cwd(), basePath);
  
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
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
      const items = fs.readdirSync(fullPath).filter(f => !f.startsWith('.'));
      return (
        <div className="space-y-12">
          <Breadcrumbs slug={slug} section="languages" />
          <div className="mb-12">
            <h1 className="text-6xl font-black text-white tracking-tighter capitalize mb-4">
              {slug[slug.length - 1].replace(/-/g, ' ')}
            </h1>
            <p className="text-xl text-neutral-500 font-medium">Select a module to begin forging.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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

  const title = data.meta.title || slug[slug.length - 1].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return (
    <div className="space-y-8">
      <Breadcrumbs slug={slug} section="languages" />
      <ModuleView 
        title={title}
        content={data.content}
        path={filePath}
        metadata={data.meta}
      />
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
      className="surface-card p-10 hover:border-blue-500/30 transition-all group shadow-sm hover:shadow-2xl"
    >
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-2">Module</p>
          <span className="text-2xl font-black text-white capitalize group-hover:text-blue-500 transition-colors tracking-tighter">{name}</span>
        </div>
        <div className="w-12 h-12 rounded-2xl bg-white/[0.03] flex items-center justify-center text-neutral-600 group-hover:text-white group-hover:bg-blue-500 transition-all">
          <ArrowRight className="w-5 h-5" />
        </div>
      </div>
    </Link>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
