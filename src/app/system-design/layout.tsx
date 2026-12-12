import type { ReactNode } from "react";
import DocsLayout from "@/components/content/DocsLayout";

export default function Layout({ children }: { children: ReactNode }) {
  return <DocsLayout dir="system-design">{children}</DocsLayout>;
}
