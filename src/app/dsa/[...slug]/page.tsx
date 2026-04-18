import { Metadata } from "next";
import { notFound } from "next/navigation";
import path from "path";
import fs from "fs";
import { getFileContent, getAllContent } from "@/lib/content";
import ModuleView from "@/components/ModuleView";
import { ChevronRight, ArrowRight } from "lucide-react";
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
  const items = getAllContent("dsa");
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
  const basePath = path.join("dsa", ...slug);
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
    title: `${title} | DSA Mastery`,
    description: data?.meta.description || `Master ${title} algorithms and data structures for technical interviews.`,
  };
}

export default async function DSATopicPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const basePath = path.join("dsa", ...slug);
  const fullPath = path.join(process.cwd(), basePath);
  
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
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
      const items = fs.readdirSync(fullPath).filter(f => !f.startsWith('.'));
      return (
        <div className="space-y-12">
          <Breadcrumbs slug={slug} section="dsa" />
          <div className="mb-8 sm:mb-12 px-4 lg:px-0">
            <h1 className="text-4xl sm:text-6xl font-black text-white tracking-tighter capitalize mb-4">
              {slug[slug.length - 1].replace(/-/g, ' ')}
            </h1>
            <p className="text-lg sm:text-xl text-neutral-500 font-medium leading-relaxed">Select a module to sharpen your algorithmic skills.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 px-4 lg:px-0">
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
    <div className="w-full max-w-7xl mx-auto space-y-8 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-4">
        <Breadcrumbs slug={slug} section="dsa" className="mb-0" />
        <BackButton />
      </div>
      <ModuleView 
        title={title}
        content={data.content}
        path={filePath}
        metadata={data.meta}
      />
    </div>
  );
}



function ProjectCard({ item, basePath }: { item: string, basePath: string }) {
  const name = item.replace(/\.md$/, '').replace(/-/g, ' ');
  const href = `/${basePath}/${item.replace(/\.md$/, '')}`;

  return (
    <Link 
      href={href}
      className="surface-card p-6 sm:p-10 hover:border-blue-500/30 transition-all group shadow-sm hover:shadow-2xl"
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
