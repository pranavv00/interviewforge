"use client";

import { MOCK_LEVELS, MOCK_TRACKS, type MockLevel, type MockTrack } from "@/lib/ai/chat";
import { useLocalJSON } from "@/lib/use-local";

export const VERDICT = {
  strong_no_hire: { label: "Strong no hire", tone: "danger" },
  no_hire: { label: "No hire", tone: "danger" },
  lean_no_hire: { label: "Lean no hire", tone: "neutral" },
  lean_hire: { label: "Lean hire", tone: "accent" },
  hire: { label: "Hire", tone: "success" },
  strong_hire: { label: "Strong hire", tone: "success" },
} as const;

type HistoryItem = { at: number; track: MockTrack; level: MockLevel; verdict: keyof typeof VERDICT; avg: number };
const EMPTY_HISTORY: HistoryItem[] = [];

function validSession(value: unknown): value is HistoryItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<HistoryItem>;
  return Number.isSafeInteger(item.at) && Number.isFinite(item.avg)
    && MOCK_TRACKS.some(t => t === item.track) && MOCK_LEVELS.some(l => l === item.level)
    && typeof item.verdict === "string" && Object.hasOwn(VERDICT, item.verdict);
}

export function useMockHistory() {
  const [stored, save] = useLocalJSON("forge-mock-history", EMPTY_HISTORY);
  return [Array.isArray(stored) ? stored.filter(validSession) : EMPTY_HISTORY, save] as const;
}
