"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Lightweight markdown for AI replies (no syntax highlighter, to keep the bundle small). */
export default function ChatMarkdown({ text, className }: { text: string; className?: string }) {
  return (
    <div
      className={cn(
        "space-y-3 text-[14.5px] leading-relaxed text-fg [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_strong]:font-semibold",
        "[&_:not(pre)>code]:rounded [&_:not(pre)>code]:border [&_:not(pre)>code]:border-line [&_:not(pre)>code]:bg-surface-2 [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-px [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.86em]",
        "[&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-line [&_pre]:bg-[var(--code-bg)] [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[12.5px] [&_pre]:leading-relaxed",
        "[&_table]:w-full [&_table]:text-[13px] [&_td]:border-b [&_td]:border-line [&_td]:px-2 [&_td]:py-1 [&_th]:border-b [&_th]:border-line-strong [&_th]:px-2 [&_th]:py-1 [&_th]:text-left",
        "[&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_blockquote]:text-fg-muted [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold",
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          img: ({ alt }) => <span className="text-fg-subtle">[image: {alt || "omitted"}]</span>,
          h1: ({ children }) => <p className="font-semibold text-fg">{children}</p>,
          h2: ({ children }) => <p className="font-semibold text-fg">{children}</p>,
          h3: ({ children }) => <p className="font-semibold text-fg">{children}</p>,
          a({ href = "", children }) {
            if (href.startsWith("/")) {
              return <Link href={href} className="text-fg underline decoration-accent underline-offset-2 hover:text-accent">{children}</Link>;
            }
            return <a href={href} target="_blank" rel="noopener noreferrer" className="text-fg underline decoration-accent underline-offset-2 hover:text-accent">{children}</a>;
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
