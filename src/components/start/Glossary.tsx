"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUp, Search } from "lucide-react";
import { Badge, Button, ButtonLink, EmptyState } from "@/components/ui";
import { GLOSSARY } from "@/data/glossary";
import { titleize } from "@/lib/utils";

const levels = ["beginner", "intermediate", "advanced"] as const;
const entries = [...GLOSSARY].sort((a, b) =>
  levels.indexOf(a.level) - levels.indexOf(b.level) || a.term.localeCompare(b.term, "en")
);

export default function Glossary() {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const needle = query.trim().toLowerCase();
  const results = entries.filter((entry) =>
    (!level || entry.level === level) &&
    (entry.term.toLowerCase().includes(needle) || entry.definition.toLowerCase().includes(needle))
  );

  return (
    <section id="glossary" aria-labelledby="glossary-title" className="mt-16 border-t border-line pt-10">
      <h2 id="glossary-title" className="text-2xl font-semibold tracking-[-0.025em]">Glossary</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-fg-muted">Search terms and definitions. Beginner terms come first.</p>
      {entries.length === 0 ? (
        <EmptyState className="mt-6" title="No terms available yet" action={<ButtonLink href="#path" variant="secondary">Back to your path</ButtonLink>} />
      ) : (
        <>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">Search terms and definitions</span>
              <Search size={17} aria-hidden="true" className="pointer-events-none absolute top-3.5 left-3.5 text-fg-muted" />
              <input
                type="search"
                placeholder="Try “array” or “cache”"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-11 w-full rounded-md border border-line-strong bg-surface pr-3 pl-10 text-base placeholder:text-fg-muted sm:text-sm"
              />
            </label>
            <select
              aria-label="Glossary level"
              value={level}
              onChange={(event) => setLevel(event.target.value)}
              className="h-11 rounded-md border border-line-strong bg-surface px-3 text-base sm:w-48 sm:text-sm"
            >
              <option value="">All levels</option>
              {levels.map((name) => <option key={name} value={name}>{titleize(name)}</option>)}
            </select>
          </div>
          <p role="status" className="my-4 font-mono text-xs text-fg-muted">
            {results.length} {results.length === 1 ? "term" : "terms"}
          </p>
          {results.length ? (
            <dl className="divide-y divide-line border-y border-line">
              {results.map(({ term, definition, level, href }) => (
                <div key={term} className="grid gap-2 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8">
                  <dt className="flex flex-wrap items-baseline gap-2 text-[15px] font-semibold [overflow-wrap:anywhere]">
                    {term}
                    <Badge tone="outline" className="rounded-md">{titleize(level)}</Badge>
                  </dt>
                  <dd className="text-[15px] leading-relaxed text-fg-muted [overflow-wrap:anywhere]">
                    {definition}
                    {href && (
                      <Link href={href} className="mt-2 flex w-fit items-center gap-2 text-sm font-medium text-fg underline-offset-4 hover:underline">
                        Related lesson<span className="sr-only"> for {term}</span>
                        <ArrowRight size={14} className="text-accent" aria-hidden="true" />
                      </Link>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <EmptyState
              title="No matching terms"
              description="Try a shorter word or search across all levels."
              action={<Button variant="secondary" onClick={() => { setQuery(""); setLevel(""); }}>Clear filters</Button>}
            />
          )}
          <ButtonLink href="#path" variant="secondary" className="mt-6">
            Back to your path <ArrowUp size={15} aria-hidden="true" />
          </ButtonLink>
        </>
      )}
    </section>
  );
}
