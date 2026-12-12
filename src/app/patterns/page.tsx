import PatternTrainer from "./PatternTrainer";

export const metadata = {
  alternates: { canonical: "/patterns" },
  title: "Pattern trainer",
  description: "Spot algorithm patterns from interview prompts and learn the cues that distinguish them.",
};

export default async function PatternsPage({ searchParams }: { searchParams: Promise<{ focus?: string | string[] }> }) {
  const { focus } = await searchParams;
  const id = typeof focus === "string" ? focus : undefined;
  return <PatternTrainer key={id} focus={id} />;
}
