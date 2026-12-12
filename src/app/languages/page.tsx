import { SectionIndex, sectionMetadata } from "@/components/content/SectionPage";

export function generateMetadata() {
  return sectionMetadata("languages");
}

export default function Page() {
  return <SectionIndex dir="languages" />;
}
