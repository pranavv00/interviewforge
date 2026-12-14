"use client";

import { useLocalJSON } from "@/lib/use-local";

export type SavedStory = { id: string; title: string; questionId?: string; competency?: string; draft: string; score?: number; updated: number };
export const STORY_KEY = "forge-stories";
const EMPTY_STORIES: SavedStory[] = [];

export function isStoryList(value: unknown): value is SavedStory[] {
  return Array.isArray(value) && value.every(s => s && typeof s.id === "string" &&
    typeof s.title === "string" && typeof s.draft === "string" &&
    (s.questionId === undefined || typeof s.questionId === "string") &&
    (s.competency === undefined || typeof s.competency === "string") &&
    (s.score === undefined || [1, 2, 3, 4].includes(s.score)));
}

export function useStoryBank() {
  const [stored, save] = useLocalJSON(STORY_KEY, EMPTY_STORIES);
  return [isStoryList(stored) ? stored : EMPTY_STORIES, save] as const;
}
