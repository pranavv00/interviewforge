import { SectionPage, sectionMetadata, type TopicProps } from "@/components/content/SectionPage";
import { sectionParams } from "@/components/content/section";

export const dynamicParams = false;

export function generateStaticParams() {
  return sectionParams("ai-engineering");
}

export async function generateMetadata({ params }: TopicProps) {
  return sectionMetadata("ai-engineering", (await params).slug);
}

export default async function Page({ params }: TopicProps) {
  return <SectionPage dir="ai-engineering" slug={(await params).slug} />;
}
