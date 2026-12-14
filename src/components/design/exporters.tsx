"use client";

import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { KINDS, type NodeKind } from "./kinds";
import { KIND_ICONS } from "./icons";
import { NODE_H, NODE_W, bounds, edgeGeometry, twoWayEdges, fmtPct, fmtRps, outlineText, sanitizeDesign, uid, type Design, type LoadStatus, type SimResult } from "./model";

const FORMAT = "interview-forge-design";

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function fileSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "design";
}

export function exportJSON(design: Design) {
  const body = { format: FORMAT, version: 1, exportedAt: new Date().toISOString(), design: { ...design, critique: null } };
  download(new Blob([JSON.stringify(body, null, 2)], { type: "application/json" }), `${fileSlug(design.name)}.json`);
}

/** Parse an exported file (or a bare design object). Always gets a fresh id so it never overwrites. */
export async function importJSON(file: File): Promise<Design | null> {
  if (file.size > 2_000_000) return null;
  try {
    const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
    if (parsed?.format !== undefined && (parsed.format !== FORMAT || parsed.version !== 1)) return null;
    const raw = parsed?.format === FORMAT ? parsed.design : parsed;
    const d = sanitizeDesign(raw);
    if (!d) return null;
    const now = Date.now();
    return { ...d, id: uid("d"), createdAt: now, updatedAt: now, rev: 0 };
  } catch {
    return null;
  }
}

export async function copyOutline(design: Design) {
  await navigator.clipboard.writeText(outlineText(design));
}

/* ------------------------------------------------------------------ */
/* PNG                                                                 */
/* ------------------------------------------------------------------ */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function clip(s: string, max: number) {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** Render the lucide icons we need to SVG markup once, via a detached React root. */
function iconMarkup(kinds: NodeKind[]) {
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() => {
    root.render(
      <>
        {kinds.map((k) => {
          const Icon = KIND_ICONS[k];
          return (
            <span key={k} data-kind={k}>
              <Icon size={16} strokeWidth={2} />
            </span>
          );
        })}
      </>,
    );
  });
  const out = new Map<NodeKind, string>();
  host.querySelectorAll<HTMLElement>("[data-kind]").forEach((el) => {
    const svg = el.querySelector("svg");
    if (svg) out.set(el.dataset.kind as NodeKind, svg.innerHTML);
  });
  root.unmount();
  return out;
}

function tokens() {
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  return {
    bg: v("--bg"),
    surface: v("--surface"),
    surface2: v("--surface-2"),
    fg: v("--fg"),
    muted: v("--fg-muted"),
    subtle: v("--fg-subtle"),
    line: v("--line-strong"),
    accent: v("--accent"),
    success: v("--success"),
    warn: v("--warn"),
    danger: v("--danger"),
    font: getComputedStyle(document.body).fontFamily,
    mono: cs.getPropertyValue("--font-mono").trim() || "ui-monospace, monospace",
  };
}

export function buildSVG(design: Design, sim: SimResult | null) {
  const t = tokens();
  const b = bounds(design.nodes) ?? { minX: 0, minY: 0, w: 400, h: 200, maxX: 400, maxY: 200 };
  const pad = 48;
  const head = 44;
  const W = Math.ceil(b.w + pad * 2);
  const H = Math.ceil(b.h + pad * 2 + head);
  const ox = pad - b.minX;
  const oy = pad + head - b.minY;
  const byId = new Map(design.nodes.map((n) => [n.id, n]));
  const twoWay = twoWayEdges(design.edges);
  const icons = iconMarkup([...new Set(design.nodes.map((n) => n.kind))]);
  const statusColor = (s: LoadStatus) => (s === "danger" ? t.danger : s === "warn" ? t.warn : s === "ok" ? t.success : t.line);

  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${esc(t.font)}">`);
  parts.push(`<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto"><path d="M 1 1.5 L 9 5 L 1 8.5 z" fill="${t.subtle}"/></marker></defs>`);
  parts.push(`<rect width="100%" height="100%" fill="${t.bg}"/>`);
  parts.push(`<text x="${pad}" y="${pad - 8}" fill="${t.fg}" font-size="15" font-weight="600">${esc(clip(design.name, 80))}</text>`);
  const sub = sim ? `Load model: ${fmtRps(sim.total)} req/s (${fmtRps(design.sim.baseRps)} × ${design.sim.multiplier})` : `${design.nodes.length} components · ${design.edges.length} connections`;
  parts.push(`<text x="${pad}" y="${pad + 12}" fill="${t.subtle}" font-size="11" font-family="${esc(t.mono)}">${esc(sub)}</text>`);
  parts.push(`<g transform="translate(${ox} ${oy})">`);

  for (const e of design.edges) {
    const a = byId.get(e.from);
    const c = byId.get(e.to);
    if (!a || !c) continue;
    const geo = edgeGeometry(a, c, twoWay.has(e.id));
    const stroke = sim ? statusColor(sim.nodes[e.to]?.status ?? "idle") : t.subtle;
    parts.push(`<path d="${geo.d}" fill="none" stroke="${stroke}" stroke-opacity="0.8" stroke-width="1.25" marker-end="url(#a)"${sim?.ignored.has(e.id) ? ' stroke-dasharray="4 4"' : ""}/>`);
    const rate = sim && (sim.edges[e.id] ?? 0) > 0 ? `${fmtRps(sim.edges[e.id])}/s` : "";
    const label = [e.label, rate].filter(Boolean).join(" · ");
    if (label) {
      const w = label.length * 6.2 + 12;
      parts.push(`<rect x="${geo.mid.x - w / 2}" y="${geo.mid.y - 9}" width="${w}" height="18" rx="5" fill="${t.bg}" stroke="${t.line}"/>`);
      parts.push(`<text x="${geo.mid.x}" y="${geo.mid.y + 3.5}" text-anchor="middle" fill="${t.muted}" font-size="10.5" font-family="${esc(t.mono)}">${esc(label)}</text>`);
    }
  }

  for (const n of design.nodes) {
    const load = sim?.nodes[n.id];
    const spec = KINDS[n.kind];
    const border = load && !spec.source ? statusColor(load.status) : t.line;
    if (n.replicas > 1) parts.push(`<rect x="${n.x + 5}" y="${n.y + 5}" width="${NODE_W}" height="${NODE_H}" rx="10" fill="${t.surface2}" stroke="${t.line}"/>`);
    parts.push(`<rect x="${n.x}" y="${n.y}" width="${NODE_W}" height="${NODE_H}" rx="10" fill="${t.surface}" stroke="${border}"/>`);
    parts.push(`<rect x="${n.x + 12}" y="${n.y + 16}" width="32" height="32" rx="7" fill="${t.surface2}" stroke="${t.line}" stroke-opacity="0.6"/>`);
    const icon = icons.get(n.kind);
    if (icon) {
      parts.push(`<g transform="translate(${n.x + 20} ${n.y + 24}) scale(0.6667)" fill="none" stroke="${t.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</g>`);
    }
    parts.push(`<text x="${n.x + 54}" y="${n.y + 29}" fill="${t.fg}" font-size="13" font-weight="500">${esc(clip(n.name, 18))}</text>`);
    const sub2 = load ? (spec.source ? `sends ${fmtRps(load.load)}/s` : `${fmtRps(load.load)} / ${fmtRps(load.capacity)} · ${fmtPct(load.util)}`) : n.note || spec.label;
    parts.push(`<text x="${n.x + 54}" y="${n.y + 45}" fill="${load && !spec.source ? border : t.subtle}" font-size="10.5" font-family="${esc(t.mono)}">${esc(clip(sub2, 22))}</text>`);
    if (n.replicas > 1) {
      const label = `×${n.replicas}`;
      const w = label.length * 6.4 + 8;
      parts.push(`<rect x="${n.x + NODE_W - w + 8}" y="${n.y - 8}" width="${w}" height="16" rx="5" fill="${t.bg}" stroke="${t.line}"/>`);
      parts.push(`<text x="${n.x + NODE_W - w / 2 + 8}" y="${n.y + 3.5}" text-anchor="middle" fill="${t.muted}" font-size="10" font-family="${esc(t.mono)}">${label}</text>`);
    }
  }
  parts.push(`</g>`);
  parts.push(`<text x="${W - pad}" y="${H - 16}" text-anchor="end" fill="${t.subtle}" font-size="10.5">Interview Forge · design canvas</text>`);
  parts.push(`</svg>`);
  return { svg: parts.join(""), width: W, height: H };
}

export async function exportPNG(design: Design, sim: SimResult | null) {
  const { svg, width, height } = buildSVG(design, sim);
  const scale = Math.min(2, 8_000 / Math.max(width, height));
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Could not render the image."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available.");
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not encode the PNG.");
    download(blob, `${fileSlug(design.name)}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}
