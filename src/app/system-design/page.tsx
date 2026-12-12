import { SectionIndex, sectionMetadata } from "@/components/content/SectionPage";

export function generateMetadata() {
  return sectionMetadata("system-design");
}

export default function Page() {
  return <SectionIndex dir="system-design" />;
}
