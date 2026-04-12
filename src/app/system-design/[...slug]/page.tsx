import { Metadata } from "next";
import { notFound } from "next/navigation";
import path from "path";
import fs from "fs";
import { getFileContent, getAllContent } from "@/lib/content";
import ModuleView from "@/components/ModuleView";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import React from 'react';

export async function generateStaticParams() {
  const items = getAllContent("system-design");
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
  const basePath = path.join("system-design", ...slug);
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
    title: `${title} | System Design`,
    description: data?.meta.description || `Industrial-grade architecture for ${title}.`,
  };
}

export default async function SystemDesignPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const basePath = path.join("system-design", ...slug);
  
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
    return notFound();
  }

  const data = getFileContent(filePath);
  if (!data) return notFound();

  const title = data.meta.title || slug[slug.length - 1].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());

  return (
    <div className="space-y-8">
      <Breadcrumbs slug={slug} section="system-design" />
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

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
