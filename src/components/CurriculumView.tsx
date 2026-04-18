"use client";

import React from "react";
import { Curriculum } from "@/lib/content";
import ModuleCard from "./ModuleCard";
import { motion } from "framer-motion";
import { BookOpen, Code2, Database, Layout, Lightbulb, Search, Settings, Terminal, Zap, Layers } from "lucide-react";

interface CurriculumViewProps {
  curriculum: Curriculum;
}

const ICON_MAP = {
  "Core Concepts": "BookOpen",
  "Problem Solving": "Zap",
  "Data Structures": "Database",
  "Algorithms": "Terminal",
  "Searching": "Search",
  "Sorting": "Settings",
  "Roadmaps": "Layout",
  "Notes": "Lightbulb",
  "Javascript Notes": "Code2",
  "Java Notes": "Code2",
  "CPP-Notes": "Code2",
  "System Design": "Layers",
  "Core Architecture Blueprints": "Layers",
  "High Availability": "Layers",
  "Technical Tracks": "Layout",
};

const COLOR_MAP = [
  "bg-blue-500",
  "bg-purple-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-indigo-500",
  "bg-cyan-500",
];

export default function CurriculumView({ curriculum }: CurriculumViewProps) {
  return (
    <div className="space-y-16 py-8">
      {curriculum.categories.map((category, catIndex) => {
        const iconName = ICON_MAP[category.title as keyof typeof ICON_MAP] || "BookOpen";
        const color = COLOR_MAP[catIndex % COLOR_MAP.length];
        
        return (
          <section key={category.title}>
            <div className="flex items-center gap-4 mb-8">
              <div className={`w-1 h-8 rounded-full ${color}`} />
              <h2 className="text-2xl sm:text-3xl font-bold text-white uppercase tracking-tight">
                {category.title}
              </h2>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {category.items.map((item, index) => (
                <ModuleCard
                  key={item.path}
                  title={item.title}
                  description={item.description || ""}
                  count={1}
                  href={`/${item.path.replace(/\.md$/, '')}`}
                  iconName={iconName}
                  color={color}
                  index={index}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

