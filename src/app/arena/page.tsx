import Arena from "./Arena";

export const metadata = {
  alternates: { canonical: "/arena" },
  title: "Arena",
  description: "Test your DSA, system design and language knowledge in 60-second rounds. Review every answer and track your best scores.",
};

export default function ArenaPage() {
  return <Arena />;
}
