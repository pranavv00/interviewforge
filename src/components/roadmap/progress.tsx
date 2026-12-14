"use client";

import { useSyncExternalStore } from "react";
import { setCheck } from "@/components/practice/daily";
import { Progress } from "@/components/ui";
import { progressActions } from "@/lib/progress";

const unsaved = new Map<string, string>();
const changeEvent = "forge-roadmap-change";

function subscribe(update: () => void) {
  function onStorage(event: StorageEvent) {
    if (!event.key || event.key.startsWith("roadmap_progress_")) update();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, update);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, update);
  };
}

function read(key: string) {
  try {
    return unsaved.get(key) ?? localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
}

function parse(raw: string, ids: number[]) {
  try {
    const saved: unknown = JSON.parse(raw);
    return Array.isArray(saved) ? ids.filter((id) => saved.includes(id)) : [];
  } catch {
    return [];
  }
}

export function roadmapFinished(roadmapId: string, ids: number[]) {
  return ids.length > 0 && parse(read("roadmap_progress_" + roadmapId), ids).length === ids.length;
}

export function useRoadmapProgress(roadmapId: string, ids: number[]) {
  const key = `roadmap_progress_${roadmapId}`;
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "[]");
  const completed = parse(raw, ids);

  function setDone(id: number, checked: boolean) {
    const previous = parse(read(key), ids);
    if (previous.includes(id) === checked) return;
    const next = checked ? [...previous, id] : previous.filter((item) => item !== id);
    const value = JSON.stringify(next);
    try {
      localStorage.setItem(key, value);
      unsaved.delete(key);
    } catch {
      unsaved.set(key, value);
    }
    if (previous.length === ids.length || next.length === ids.length) {
      setCheck("roadmap:" + roadmapId, next.length === ids.length);
    }
    window.dispatchEvent(new Event(changeEvent));
    if (checked) progressActions.logActivity();
  }

  return { completed, setDone, unsaved: unsaved.has(key) };
}

export function StepCount({ done, total }: { done: number; total: number }) {
  return (
    <div className="space-y-2">
      <p className="text-sm tabular-nums" aria-live="polite">
        {done} of {total} steps done
      </p>
      <div aria-hidden="true">
        <Progress value={total ? (done / total) * 100 : 0} className="bg-line-strong" />
      </div>
    </div>
  );
}

export function RoadmapProgress({ roadmapId, stepIds }: { roadmapId: string; stepIds: number[] }) {
  const { completed } = useRoadmapProgress(roadmapId, stepIds);
  return <StepCount done={completed.length} total={stepIds.length} />;
}
