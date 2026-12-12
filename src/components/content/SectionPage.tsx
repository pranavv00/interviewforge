import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { BookOpen, Clock3 } from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import ModuleView from "@/components/ModuleView";
import { EmptyState, PageHeader } from "@/components/ui";
import { getFileContent } from "@/lib/content";
import { titleize } from "@/lib/utils";
import Curriculum from "./Curriculum";
import { directoryTree, getSection, type Section } from "./section";
import { topicsIn, type Chapter } from "./topics";

export type TopicProps = { params: Promise<{ slug: string[] }> };

function resolve(dir: Section, slug: string[]) {
  const section = getSection(dir);
  const base = [dir, ...slug].join("/");
  const route = section.routes.get(base);
  if (!route) {
    const parent = base.replace(/\/(README|index)$/i, "");
    if (parent !== base && (parent === dir || section.routes.has(parent))) permanentRedirect("/" + parent);
    notFound();
  }
  const title = route.topic?.title ?? route.directory!.title;
  const description = route.topic?.description || `Explore ${title} in the ${section.title} curriculum with examples and interview practice.`;
  return { section, title, description, href: "/" + base, topic: route.topic };
}

export function sectionMetadata(dir: Section, slug?: string[]): Metadata {
  const page = slug ? resolve(dir, slug) : getSection(dir);
  return {
    title: "indexTitle" in page ? page.indexTitle : page.title,
    description: page.description,
    alternates: { canonical: page.href },
  };
}

function Listing({ title, description, tree }: { title: string; description: string; tree: Chapter[] }) {
  const topics = topicsIn(tree);
  const minutes = topics.reduce((total, topic) => total + (topic.minutes ?? 0), 0);
  const duration = [minutes >= 60 && `${Math.floor(minutes / 60)} hr`, minutes % 60 > 0 && `${minutes % 60} min`].filter(Boolean).join(" ");

  return (
    <div className="mx-auto max-w-3xl [overflow-wrap:anywhere] lg:mx-0">
      <PageHeader eyebrow="Study notes" title={title} description={description} className="pt-0 pb-4" />
      {topics.length ? (
        <>
          <div className="mb-7 flex items-center gap-5 font-mono text-xs text-fg-muted">
            <span className="flex items-center gap-2"><BookOpen className="size-3.5" aria-hidden />{topics.length} {topics.length === 1 ? "topic" : "topics"}</span>
            <span className="flex items-center gap-2"><Clock3 className="size-3.5" aria-hidden />{duration}</span>
          </div>
          <Curriculum tree={tree} />
        </>
      ) : (
        <EmptyState className="mt-4" title="No topics published yet" description="New notes will appear here as they’re published." />
      )}
    </div>
  );
}

export function SectionIndex({ dir }: { dir: Section }) {
  const { tree, indexTitle, description } = getSection(dir);
  return <Listing title={indexTitle} description={description} tree={tree} />;
}

export function SectionPage({ dir, slug }: { dir: Section; slug: string[] }) {
  const { section, title, description, href, topic } = resolve(dir, slug);
  const labels = slug.map((part, i) => {
    const parent = section.routes.get([dir, ...slug.slice(0, i + 1)].join("/"));
    return parent?.topic?.title ?? parent?.directory?.title ?? titleize(part);
  });
  const breadcrumbs = <Breadcrumbs section={dir} slug={slug} labels={labels} />;
  if (!topic) {
    return (
      <>
        <div className="mx-auto max-w-3xl lg:mx-0">{breadcrumbs}</div>
        <Listing title={title} description={description} tree={directoryTree(section.tree, href)} />
      </>
    );
  }

  const doc = getFileContent(topic.path);
  if (!doc) notFound();
  const i = section.topics.findIndex((item) => item.path === topic.path);
  return (
    <ModuleView
      topic={{ ...topic, href }} section={section.title} breadcrumbs={breadcrumbs}
      markdown={doc.content} previous={section.topics[i - 1]} next={section.topics[i + 1]}
    />
  );
}
