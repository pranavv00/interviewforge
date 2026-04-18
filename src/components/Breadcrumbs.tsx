"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface BreadcrumbsProps {
  slug: string[];
  section: string;
  className?: string;
}

export default function Breadcrumbs({ slug, section, className }: BreadcrumbsProps) {
  return (
    <nav className={cn(
      "flex items-center gap-3 text-[10px] text-neutral-600 font-black uppercase tracking-[0.2em] mb-12 overflow-x-auto whitespace-nowrap pb-2 scrollbar-hide shrink-0",
      className
    )}>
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
