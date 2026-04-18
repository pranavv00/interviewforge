"use client";

import React from "react";
import Link from "next/link";
import { Terminal } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  hideText?: boolean;
}

export default function Logo({ className, size = "md", hideText = false }: LogoProps) {
  const sizeClasses = {
    sm: { icon: "w-8 h-8 rounded-xl", svg: "w-4 h-4", text: "text-xs" },
    md: { icon: "w-11 h-11 rounded-2xl", svg: "w-5 h-5", text: "text-base sm:text-lg" },
    lg: { icon: "w-14 h-14 rounded-3xl", svg: "w-7 h-7", text: "text-xl sm:text-2xl" },
  };

  return (
    <Link href="/" className={cn("flex items-center gap-3.5 group cursor-pointer", className)}>
      <div className="relative flex-shrink-0">
        <div className={cn(
          "bg-white flex items-center justify-center group-hover:rotate-6 transition-all duration-700 shadow-[0_0_30px_rgba(255,255,255,0.1)]",
          sizeClasses[size].icon
        )}>
          <Terminal className={cn("text-black", sizeClasses[size].svg)} />
        </div>
        <div className="absolute -inset-2 bg-white/10 blur-xl rounded-2xl -z-10 group-hover:opacity-100 opacity-0 transition-opacity" />
      </div>

      {!hideText && (
        <div className="min-w-0 flex flex-col justify-center">
          <h1 className={cn(
            "font-bold font-[family-name:var(--font-silkscreen)] leading-none tracking-tighter whitespace-nowrap",
            sizeClasses[size].text
          )}>
            <span className="text-white">Interview</span>
            <span className="text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 via-orange-400 to-orange-600 font-extrabold">Forge</span>
          </h1>
          {size !== "sm" && (
            <p className="text-[9px] text-neutral-500 font-black uppercase tracking-[0.2em] mt-1 italic font-sans truncate">V1.0 PRIME RELEASE</p>
          )}
        </div>
      )}
    </Link>
  );
}
