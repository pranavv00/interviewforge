import React from "react";
import { notFound } from "next/navigation";
import { getBlogBySlug } from "@/lib/blogs";
import MarkdownRenderer from "@/components/MarkdownRenderer";
import { Calendar, Clock, ChevronLeft, Share2, Sparkles, User, Bookmark } from "lucide-react";
import Link from "next/link";
import * as motion from "framer-motion/client";

export default async function BlogDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const blog = getBlogBySlug(slug);

  if (!blog) {
    return notFound();
  }

  return (
    <div className="min-h-screen pb-40">
      {/* Background Ambience */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-1/2 h-[500px] bg-blue-600/5 blur-[150px] -z-10 opacity-30" />
        <div className="absolute top-1/2 left-0 w-1/3 h-[500px] bg-purple-600/5 blur-[150px] -z-10 opacity-20" />
      </div>

      <main className="relative z-10 pt-20">
        <div className="max-w-4xl mx-auto px-6">
          {/* Navigation Bar */}
          <nav className="flex items-center justify-between mb-24 border-b border-white/5 pb-8">
            <Link 
              href="/blogs" 
              className="group flex items-center gap-3 text-[10px] font-black text-neutral-500 hover:text-white uppercase tracking-[0.4em] transition-all"
            >
              <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
              Return to Chronicles
            </Link>
            <div className="flex items-center gap-6">
               <button className="text-neutral-500 hover:text-white transition-colors">
                  <Share2 className="w-4 h-4" />
               </button>
               <button className="text-neutral-500 hover:text-white transition-colors">
                  <Bookmark className="w-4 h-4" />
               </button>
            </div>
          </nav>

          {/* Article Header */}
          <header className="mb-24 space-y-12">
            <div className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-black uppercase tracking-[0.3em]">
               <Sparkles className="w-4 h-4" />
               Expert Analysis
            </div>
            
            <h1 className="text-6xl md:text-8xl font-black text-white tracking-tighter leading-[0.9] text-left">
              {blog.meta.title.toUpperCase()}
            </h1>
            
            <p className="text-2xl text-neutral-400 leading-relaxed font-medium italic border-l-4 border-blue-500/30 pl-8">
              {blog.meta.excerpt}
            </p>

            <div className="flex flex-wrap items-center justify-between pt-12 gap-8">
               <div className="flex items-center gap-6">
                  <div className="w-16 h-16 rounded-full bg-blue-500 font-black text-white flex items-center justify-center text-xl shadow-2xl">
                     {blog.meta.author[0]}
                  </div>
                  <div>
                     <p className="text-xl font-black text-white leading-none mb-1">{blog.meta.author}</p>
                     <p className="text-[10px] text-neutral-500 font-black uppercase tracking-widest leading-none">Senior Forge Architect</p>
                  </div>
               </div>
               
               <div className="flex items-center gap-10">
                  <div className="flex flex-col items-end gap-1">
                     <div className="flex items-center gap-2 text-[10px] font-black text-white uppercase tracking-widest">
                        <Calendar className="w-3.5 h-3.5" />
                        PUBLISHED
                     </div>
                     <p className="text-sm font-bold text-neutral-500">{blog.meta.date}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                     <div className="flex items-center gap-2 text-[10px] font-black text-white uppercase tracking-widest">
                        <Clock className="w-3.5 h-3.5" />
                        READ TIME
                     </div>
                     <p className="text-sm font-bold text-neutral-500">{blog.meta.readTime}</p>
                  </div>
               </div>
            </div>
          </header>

          {/* Featured Image Placeholder / Visual */}
          <div className="relative w-full aspect-[21/9] rounded-[60px] overflow-hidden border border-white/5 mb-24 shadow-3xl">
             <div className="absolute inset-0  opacity-20" />
             <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-transparent to-purple-600/20" />
             <div className="absolute inset-0 flex items-center justify-center">
                <p className="text-white/5 text-[180px] font-black tracking-tighter select-none">FORGE</p>
             </div>
          </div>

          {/* Reading Content */}
          <article className="prose prose-invert prose-lg max-w-none prose-headings:font-black prose-headings:tracking-tighter prose-headings:uppercase prose-p:text-neutral-400 prose-p:leading-relaxed prose-a:text-blue-400">
             <MarkdownRenderer content={blog.content} />
          </article>

          {/* Author Footer Card */}
          <footer className="mt-32 pt-20 border-t border-white/5">
             <div className="glass rounded-[60px] p-12 flex flex-col items-center text-center space-y-8 relative overflow-hidden group">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-blue-600/5 blur-[100px] -z-10" />
                <div className="w-24 h-24 rounded-full bg-blue-500 flex items-center justify-center font-black text-white text-4xl shadow-3xl">
                   {blog.meta.author[0]}
                </div>
                <div className="space-y-4 max-w-xl mx-auto">
                   <h4 className="text-2xl font-black text-white tracking-tight uppercase">Written by {blog.meta.author}</h4>
                   <p className="text-neutral-500 font-medium">Technical architect at InterviewForge. Dedicated to distilling complex engineering patterns into structural mental models for the world's most ambitious developers.</p>
                </div>
                <div className="flex items-center gap-4">
                   <button className="px-8 py-3 rounded-xl bg-white text-black font-black text-[10px] uppercase tracking-widest hover:scale-105 transition-all">Follow Architect</button>
                   <button className="px-8 py-3 rounded-xl glass border-white/10 text-white font-black text-[10px] uppercase tracking-widest hover:border-white/30 transition-all">Support Content</button>
                </div>
             </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
