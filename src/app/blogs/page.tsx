import React from "react";
import Link from "next/link";
import { getAllBlogs } from "@/lib/blogs";
import { Calendar, Clock, ArrowRight, Sparkles, ChevronRight } from "lucide-react";
import * as motion from "framer-motion/client";

export default function BlogsPage() {
  const blogs = getAllBlogs();
  const featuredBlog = blogs[0];
  const otherBlogs = blogs.slice(1);

  return (
    <div className="min-h-screen pb-32">
      <div className="max-w-7xl mx-auto px-6 md:px-12 space-y-24">
        {/* Header Section */}
        <header className="pt-24 pb-12 text-center relative overflow-hidden">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-[400px] bg-blue-600/5 blur-[150px] -z-10 opacity-30 pointer-events-none" />
          
          <div className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-black uppercase tracking-[0.3em] mb-12 shadow-2xl">
            <Sparkles className="w-4 h-4" />
            Forge Intelligence
          </div>
          
          <h1 className="text-7xl md:text-9xl font-black text-white mb-8 tracking-tighter leading-[0.8]">
            THE FORGE <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-neutral-200 via-white to-neutral-500 italic">CHRONICLES.</span>
          </h1>
          
          <p className="text-neutral-500 text-xl md:text-2xl max-w-2xl mx-auto leading-relaxed font-medium">
            Expert insights from the heart of the matrix. Redefining your technical intuition.
          </p>
        </header>

        {/* Featured Blog */}
        {featuredBlog && (
          <section>
             <Link href={`/blogs/${featuredBlog.slug}`} className="group block">
                <div className="glass rounded-[60px] p-10 md:p-20 border border-white/5 relative overflow-hidden transition-all duration-700 hover:border-white/20 shadow-premium">
                   <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-blue-600/10 to-transparent blur-3xl -z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-1000" />
                   
                   <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
                      <div className="space-y-10">
                         <div className="flex items-center gap-6">
                            <span className="px-4 py-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-black uppercase tracking-widest">{featuredBlog.category}</span>
                            <div className="flex items-center gap-2 text-[10px] font-black text-neutral-600 uppercase tracking-widest">
                               <Calendar className="w-3 h-3" />
                               {featuredBlog.date}
                            </div>
                         </div>
                         
                         <h2 className="text-5xl md:text-6xl lg:text-7xl font-black text-white tracking-tighter leading-none group-hover:text-blue-400 transition-colors">
                            {featuredBlog.title.toUpperCase()}
                         </h2>
                         
                         <p className="text-2xl text-neutral-500 leading-relaxed font-normal italic">
                            {featuredBlog.excerpt}
                         </p>
                         
                         <div className="flex items-center justify-between pt-10 border-t border-white/5">
                            <div className="flex items-center gap-4">
                               <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center font-black text-blue-500">
                                  {featuredBlog.author[0]}
                               </div>
                               <div>
                                  <p className="text-sm font-black text-white leading-none">{featuredBlog.author}</p>
                                  <p className="text-[10px] text-neutral-500 font-bold uppercase tracking-widest mt-1">Founding Architect</p>
                               </div>
                            </div>
                            <div className="flex items-center gap-3 text-white font-black text-xs uppercase tracking-[0.2em] group-hover:translate-x-3 transition-transform">
                               Read Evolution
                               <ArrowRight className="w-5 h-5" />
                            </div>
                         </div>
                      </div>
                      
                      <div className="relative aspect-[4/3] rounded-[40px] overflow-hidden border border-white/10 shadow-3xl grayscale group-hover:grayscale-0 transition-all duration-1000">
                         <div className="absolute inset-0  opacity-20" />
                         <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 via-transparent to-purple-600/20" />
                         <div className="absolute inset-0 flex items-center justify-center text-white/5 font-black text-[200px] tracking-tighter select-none">BLOG</div>
                      </div>
                   </div>
                </div>
             </Link>
          </section>
        )}

        {/* Blog Feed */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
          {otherBlogs.map((blog) => (
            <Link key={blog.slug} href={`/blogs/${blog.slug}`} className="group block h-full">
               <div className="glass rounded-[48px] p-10 border border-white/5 h-full relative overflow-hidden transition-all duration-700 hover:border-white/20 flex flex-col justify-between">
                  <div className="space-y-8">
                     <div className="flex items-center justify-between">
                        <span className="text-[9px] font-black text-blue-500 uppercase tracking-widest opacity-60">{blog.category}</span>
                        <div className="flex items-center gap-2 text-[9px] font-black text-neutral-600 uppercase tracking-widest">
                           <Clock className="w-3 h-3" />
                           {blog.readTime}
                        </div>
                     </div>
                     
                     <h3 className="text-3xl font-black text-white tracking-tighter leading-tight group-hover:text-blue-400 transition-colors">
                        {blog.title.toUpperCase()}
                     </h3>
                     
                     <p className="text-neutral-500 font-medium leading-relaxed italic line-clamp-3">
                        {blog.excerpt}
                     </p>
                  </div>
                  
                  <div className="mt-12 pt-8 border-t border-white/5 flex items-center justify-between">
                     <p className="text-[10px] font-black text-neutral-600 uppercase tracking-widest">{blog.author}</p>
                     <ChevronRight className="w-5 h-5 text-neutral-700 group-hover:text-white transition-all transform group-hover:translate-x-1" />
                  </div>
               </div>
            </Link>
          ))}
        </section>
        
        {/* Footer Interaction */}
        <section className="text-center py-20 border-t border-white/5">
           <h4 className="text-2xl font-black text-neutral-700 uppercase tracking-[0.5em] mb-12">End of Transmition</h4>
           <Link href="/roadmaps" className="px-10 py-5 glass rounded-2xl font-black text-[10px] uppercase tracking-[0.4em] hover:bg-white hover:text-black transition-all">
              Return to Forge
           </Link>
        </section>
      </div>
    </div>
  );
}
