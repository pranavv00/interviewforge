import { SectionPage, sectionMetadata, type TopicProps } from "@/components/content/SectionPage";
import { sectionParams } from "@/components/content/section";

export const dynamicParams = false;

export function generateStaticParams() {
  return sectionParams("dsa");
}

export async function generateMetadata({ params }: TopicProps) {
  return sectionMetadata("dsa", (await params).slug);
}

export default async function Page({ params }: TopicProps) {
  return <SectionPage dir="dsa" slug={(await params).slug} />;
}
