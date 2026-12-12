import { SectionPage, sectionMetadata, type TopicProps } from "@/components/content/SectionPage";
import { sectionParams } from "@/components/content/section";

export const dynamicParams = false;

export function generateStaticParams() {
  return sectionParams("system-design");
}

export async function generateMetadata({ params }: TopicProps) {
  return sectionMetadata("system-design", (await params).slug);
}

export default async function Page({ params }: TopicProps) {
  return <SectionPage dir="system-design" slug={(await params).slug} />;
}
