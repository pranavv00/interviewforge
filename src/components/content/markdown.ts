import type { Root } from "mdast";
import { toString } from "mdast-util-to-string";
import { visit } from "unist-util-visit";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import { slugifyHeading } from "@/lib/utils";
import { cleanHeading } from "./headings";

export type Heading = { title: string; id: string; depth: 2 | 3 };

// The notes use inline TeX for Big O and short expressions. Format just this
// notation in prose, leaving fenced examples, inline code and prices alone.
const symbols: Record<string, string> = {
  log: "log", times: "×", cdot: "·", alpha: "α", le: "≤", ge: "≥", approx: "≈",
  rightarrow: "→", pmod: "mod", sim: "∼", wedge: "∧",
};

function notation(text: string) {
  return text.replace(/\$([^\s$](?:[^$\n]*[^\s$])?)\$(?![\d$])/g, (raw, expression: string) => {
    const value = expression
      .replace(/\\text\{([^{}]+)\}/g, "$1")
      .replace(/\\sqrt\{([^{}]+)\}/g, "√($1)")
      .replace(/\\([a-z]+)/gi, (command, name: string) => symbols[name] ?? command)
      .replace(/\^\{th\}/g, "ᵗʰ")
      .replace(/\^2\b/g, "²").replace(/\^3\b/g, "³").replace(/\^n\b/g, "ⁿ");
    return value.includes("\\") ? raw : value;
  });
}

// Both the outline and react-markdown run the same transform. Fenced code, repeated
// headings and inline formatting must produce identical anchors in both places.
function prepare(tree: Root, pageTitle?: string) {
  const headings: Heading[] = [];
  const ids = new Set<string>();
  const first = tree.children[0];
  if (first?.type === "heading" && first.depth === 1) {
    // Older notes lead with an emoji and a second, more decorative page title.
    // Keep a distinct opening section in the outline, demoted to h2 below.
    const heading = toString(first).trim();
    const title = pageTitle?.toLowerCase();
    const plain = cleanHeading(heading).toLowerCase();
    if (!title || plain === title || plain.startsWith(title + ":") || /^\p{Extended_Pictographic}/u.test(heading)) {
      tree.children.shift();
    }
  }
  tree.children = tree.children.filter((item, i, items) => {
    const next = items[i + 1];
    return !(item.type === "thematicBreak" && next?.type === "heading" && next.depth === 2);
  });

  visit(tree, "text", (node) => {
    if (node.value.includes("$")) node.value = notation(node.value);
  });

  visit(tree, "heading", (node) => {
    if (node.depth === 1) node.depth = 2;
    const start = node.children[0];
    if (start?.type === "text") start.value = cleanHeading(start.value) + (/\s$/.test(start.value) ? " " : "");
    if (node.depth !== 2 && node.depth !== 3) return;
    const title = cleanHeading(toString(node));
    const base = slugifyHeading(title) || "section";
    let id = base;
    let n = 2;
    while (ids.has(id)) id = base + "-" + n++;
    ids.add(id);
    node.data = { ...node.data, hProperties: { id } };
    headings.push({ title, id, depth: node.depth });
  });

  visit(tree, "blockquote", (node) => {
    const paragraph = node.children[0];
    if (paragraph?.type !== "paragraph") return;
    const prefix = paragraph.children[0];
    if (prefix?.type !== "text") return;
    const alert = prefix.value.match(/^\[!(NOTE|TIP|WARNING)\]\s*/i);
    if (!alert) return;
    node.data = { ...node.data, hProperties: { "data-alert": alert[1].toLowerCase() } };
    prefix.value = prefix.value.slice(alert[0].length);
    if (!prefix.value && paragraph.children.length === 1) node.children.shift();
  });
  return headings;
}

export function readerMarkdown(options: { pageTitle?: string }) {
  return (tree: Root) => { prepare(tree, options.pageTitle); };
}

const parser = unified().use(remarkParse).use(remarkGfm);

export function getHeadings(markdown: string, pageTitle?: string) {
  return prepare(parser.parse(markdown), pageTitle);
}
