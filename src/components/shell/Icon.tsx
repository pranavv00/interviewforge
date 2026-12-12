"use client";

import {
  Map, Binary, Network, Sparkles, Code2, MessagesSquare, ScanSearch, Repeat, Zap, FileCode2,
  BookUser, FileText, Newspaper, LayoutDashboard, Bug, Compass, Library, BriefcaseBusiness, Workflow, Circle, type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Map, Binary, Network, Sparkles, Code2, MessagesSquare, ScanSearch, Repeat, Zap, FileCode2,
  BookUser, FileText, Newspaper, LayoutDashboard, Bug, Compass, Library, BriefcaseBusiness, Workflow,
};

export function Icon({ name, className }: { name: string; className?: string }) {
  const C = ICONS[name] ?? Circle;
  return <C className={className} aria-hidden="true" />;
}
