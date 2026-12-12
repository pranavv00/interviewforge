import DebugDrills from "./DebugDrills";

export const metadata = {
  alternates: { canonical: "/debug" },
  title: "Debug drills",
  description: "Read short snippets, find the faulty lines and compare your fix with the explanation. Practice offline in Python, JavaScript, Java and C++.",
};

export default function DebugPage() {
  return <DebugDrills />;
}
