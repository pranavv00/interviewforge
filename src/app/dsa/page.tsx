import { SectionIndex, sectionMetadata } from "@/components/content/SectionPage";

export function generateMetadata() {
  return sectionMetadata("dsa");
}

export default function Page() {
  return <SectionIndex dir="dsa" />;
}
