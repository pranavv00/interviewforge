import { SectionIndex, sectionMetadata } from "@/components/content/SectionPage";

export function generateMetadata() {
  return sectionMetadata("ai-engineering");
}

export default function Page() {
  return <SectionIndex dir="ai-engineering" />;
}
