import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ButtonLink, Container, PageHeader } from "@/components/ui";
import RoadmapJourney from "@/components/RoadmapJourney";
import { getRoadmaps, roadmapDetails } from "../data";

type Props = { params: Promise<{ slug: string[] }> };

export function generateStaticParams() {
  return getRoadmaps().map(({ id }) => ({ slug: id.split("/") }));
}

async function findRoadmap(params: Props["params"]) {
  const { slug } = await params;
  const roadmap = getRoadmaps().find(({ id }) => id === slug.join("/"));
  if (!roadmap) notFound();
  return roadmap;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, title, description } = await findRoadmap(params);
  const canonical = `/roadmaps/${id}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical },
  };
}

export default async function RoadmapPage({ params }: Props) {
  const { id, title, description, path } = await findRoadmap(params);
  const { steps, duration } = roadmapDetails(path);
  return (
    <Container className="max-w-4xl pt-8 sm:pt-12">
      <ButtonLink href="/roadmaps" variant="ghost" size="sm" className="-ml-3 mb-3">
        <ArrowLeft aria-hidden className="size-4" /> All roadmaps
      </ButtonLink>
      <PageHeader eyebrow={duration} title={title} description={description} className="pb-6" />
      <RoadmapJourney roadmapId={id} steps={steps} />
    </Container>
  );
}
