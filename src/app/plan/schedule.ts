// Count calendar days in the learner's time zone without DST shifts.
const day = 86_400_000;
const maxDays = 1827; // Bound the number of week cards to about five years.

function calendarDay(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(value) ? ms / day : NaN;
}

export function latestInterviewDate(today: string) {
  return new Date((calendarDay(today) + maxDays) * day).toISOString().slice(0, 10);
}

export function planDuration(start: unknown, interviewDate: unknown) {
  const utcToday = Math.floor(Date.now() / day);
  const today = start === undefined ? utcToday : calendarDay(start);
  if (!Number.isFinite(today) || Math.abs(today - utcToday) > 1) return null;
  const days = interviewDate === "" ? 28 : calendarDay(interviewDate) - today;
  if (!Number.isFinite(days) || days < 0 || days > maxDays) return null;
  return { weeks: Math.max(1, Math.ceil(days / 7)), finalDays: days === 0 ? 1 : days % 7 || 7 };
}
