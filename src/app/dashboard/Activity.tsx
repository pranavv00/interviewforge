import { Card } from "@/components/ui";
import { cn, localDateKey } from "@/lib/utils";

const levels = ["bg-surface-2", "bg-accent/20", "bg-accent/40", "bg-accent/70", "bg-accent"];
const month = new Intl.DateTimeFormat("en", { month: "short" });
const day = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });

export default function Activity({ activity, today }: { activity: Record<string, number>; today: Date }) {
  const weeks = Array.from({ length: 20 }, (_, i) => {
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay() - (19 - i) * 7);
    return start;
  });
  const todayKey = localDateKey(today);
  const total = Object.entries(activity).reduce((sum, [date, n]) =>
    date >= localDateKey(weeks[0]) && date <= todayKey ? sum + n : sum, 0);
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">Activity</h2>
        <span className="font-mono text-xs text-fg-muted">20 weeks</span>
      </div>
      <div className="mx-auto grid max-w-80 grid-cols-[repeat(20,minmax(0,1fr))] gap-[3px]">
        {weeks.map((start, i) => (
          <div key={localDateKey(start)} className="grid min-w-0 content-start gap-[3px]">
            <span className="relative mb-1 block h-4">
              <span className="absolute left-0 top-0 whitespace-nowrap font-mono text-[11px] text-fg-muted">
                {i < 18 && (i === 0 ? start.getDate() < 15 : start.getMonth() !== weeks[i - 1].getMonth()) && month.format(start)}
              </span>
            </span>
            {Array.from({ length: 7 }, (_, j) => {
              const date = new Date(start);
              date.setDate(start.getDate() + j);
              const key = localDateKey(date);
              if (key > todayKey) return null;
              const n = activity[key] ?? 0;
              const label = `${n} ${n === 1 ? "action" : "actions"} on ${day.format(date)}`;
              const level = n >= 8 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : n > 0 ? 1 : 0;
              return <span key={key} role="img" title={label} aria-label={label} className={cn("aspect-square w-full rounded-[3px]", levels[level])} />;
            })}
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
        <span>{total} {total === 1 ? "action" : "actions"}</span>
        <span className="flex items-center gap-1">Less {levels.map(level => <span key={level} className={cn("size-2.5 rounded-[3px]", level)} />)} More</span>
      </div>
    </Card>
  );
}
