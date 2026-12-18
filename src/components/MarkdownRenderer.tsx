import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import SyntaxHighlighter from "react-syntax-highlighter/dist/esm/prism";
import { ArrowUpRight, Info, Lightbulb, Link2, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import CopyCode from "./content/CopyCode";
import { readerMarkdown } from "./content/markdown";

const syntax = {
  'pre[class*="language-"]': { background: "var(--code-bg)", color: "var(--fg)" },
  comment: { color: "var(--fg-muted)" },
  punctuation: { color: "var(--fg-muted)" },
  keyword: { color: "var(--info)" },
  boolean: { color: "var(--info)" },
  function: { color: "var(--warn)" },
  string: { color: "var(--success)" },
  number: { color: "var(--warn)" },
};

function youtubeId(href: string) {
  if (!/^https?:\/\//i.test(href) || !URL.canParse(href)) return;
  const url = new URL(href);
  const host = url.hostname.replace(/^(www|m)\./, "");
  const [, path, slug] = url.pathname.split("/");
  const id = host === "youtu.be" ? path : host === "youtube.com" ?
    (path === "watch" ? url.searchParams.get("v") : ["shorts", "embed"].includes(path) && slug) : null;
  return id && /^[\w-]{11}$/.test(id) ? id : undefined;
}

function Heading({ tag: Tag, id, children }: { tag: "h2" | "h3"; id?: string; children: ReactNode }) {
  return (
    <Tag id={id} className="group">
      {children}
      {id && (
        <a href={`#${id}`} className="ml-2 inline-flex align-middle opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          aria-label={`Link to ${id.replace(/-/g, " ")}`}>
          <Link2 className="size-4" aria-hidden />
        </a>
      )}
    </Tag>
  );
}

const alerts = {
  note: { label: "Note", icon: Info, tone: "text-info" },
  tip: { label: "Tip", icon: Lightbulb, tone: "text-success" },
  warning: { label: "Warning", icon: TriangleAlert, tone: "text-warn" },
};

export default function MarkdownRenderer({ content, path, pageTitle }: { content: string; path?: string; pageTitle?: string }) {
  return (
    <div className="prose-forge min-w-0 [overflow-wrap:anywhere] [&>h2:first-child]:border-0 [&>h2:first-child]:pt-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath, [readerMarkdown, { pageTitle }]]}
        rehypePlugins={[[rehypeKatex, { output: "mathml" }]]}
        components={{
        h2: ({ id, children }) => <Heading tag="h2" id={id}>{children}</Heading>,
        h3: ({ id, children }) => <Heading tag="h3" id={id}>{children}</Heading>,
        pre({ node }) {
          const child = node?.children[0];
          if (child?.type !== "element") return null;
          const value = child.children[0];
          const code = value?.type === "text" ? value.value.replace(/\n$/, "") : "";
          const language = String(child.properties.className ?? "").replace(/^language-/, "") || "text";
          return (
            <div className="my-6 min-w-0 overflow-hidden rounded-lg border border-line-strong">
              <div className="flex items-center justify-between gap-2 border-b border-line bg-surface py-1.5 pr-1.5 pl-4">
                <span className="truncate font-mono text-xs text-fg-muted">{language === "cpp" ? "C++" : language}</span>
                <CopyCode code={code} />
              </div>
              <SyntaxHighlighter language={language} style={syntax} tabIndex={0} aria-label={language + " code"}
                className="overflow-x-auto p-4 font-mono text-[13px] leading-6 sm:text-sm sm:leading-6">
                {code}
              </SyntaxHighlighter>
            </div>
          );
        },
        table: ({ children }) => (
          <div role="region" aria-label="Scrollable table" tabIndex={0} className="my-6 overflow-x-auto rounded-lg border border-line">
            <table className="[&_td]:min-w-32 [&_th]:whitespace-nowrap">{children}</table>
          </div>
        ),
        p({ node, children }) {
          const child = node?.children.length === 1 ? node.children[0] : null;
          if (child?.type === "element" && child.tagName === "a") {
            const id = youtubeId(String(child.properties.href));
            if (id) {
              const text = child.children[0];
              return (
                <iframe src={`https://www.youtube-nocookie.com/embed/${id}`} loading="lazy" allowFullScreen
                  title={text?.type === "text" ? text.value : "YouTube video"}
                  className="my-6 aspect-video w-full rounded-lg border border-line" />
              );
            }
          }
          return <p>{children}</p>;
        },
        a({ href, children, title }) {
          if (/^(https?:)?\/\//i.test(href ?? "")) {
            return (
              <a href={href} title={title} target="_blank" rel="noopener noreferrer">
                {children}<ArrowUpRight className="ml-0.5 inline size-3.5 align-baseline" aria-hidden />
              </a>
            );
          }
          if (href && path && !/^(?:#|\?|\w+:)/.test(href)) {
            const link = new URL(href, `https://docs.local/${path}`);
            href = link.pathname.replace(/\/(README|index)\.md$/i, "").replace(/\.md$/, "") + link.search + link.hash;
          }
          return <a href={href} title={title}>{children}</a>;
        },
        blockquote({ node, children }) {
          const type = node?.properties["data-alert"];
          if (type !== "note" && type !== "tip" && type !== "warning") return <blockquote>{children}</blockquote>;
          const { icon: Icon, tone, label } = alerts[type];
          return (
            <blockquote className="border-line-strong! bg-surface!">
              <div className={cn("mb-2 flex items-center gap-2 text-sm font-semibold", tone)}><Icon className="size-4" aria-hidden />{label}</div>
              {children}
            </blockquote>
          );
        },
      }}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
