import { SectionPage, sectionMetadata, type TopicProps } from "@/components/content/SectionPage";
import { sectionParams } from "@/components/content/section";

export const dynamicParams = false;

export function generateStaticParams() {
  return sectionParams("languages");
}

export async function generateMetadata({ params }: TopicProps) {
  return sectionMetadata("languages", (await params).slug);
}

export default async function Page({ params }: TopicProps) {
  return <SectionPage dir="languages" slug={(await params).slug} />;
}
