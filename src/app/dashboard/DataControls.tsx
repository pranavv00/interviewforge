import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui";
import { clearChecks } from "@/components/practice/daily";
import { progressActions, useUnsavedProgress, validBackup } from "@/lib/progress";
import { localDateKey } from "@/lib/utils";

export default function DataControls({ refresh }: { refresh: () => void }) {
  const unsaved = useUnsavedProgress();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  function download() {
    const file = new Blob([progressActions.exportJSON()], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `forge-progress-${localDateKey()}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function restore(file: File) {
    try {
      const backup: unknown = JSON.parse(await file.text());
      if (!validBackup(backup)) {
        setMessage("Invalid backup. Choose a JSON file exported from this dashboard.");
        return;
      }
      if (!window.confirm("Replace this browser’s study progress with the selected backup?")) return;
      if (!progressActions.restore(backup)) {
        setMessage("Could not import the backup. Check browser storage and try again. Your progress is unchanged.");
        return;
      }
      clearChecks();
      refresh();
      setMessage("Progress imported.");
    } catch {
      setMessage("Could not read this backup. Choose a valid JSON file.");
    }
  }

  function reset() {
    if (!window.confirm("Reset lessons, activity, patterns, reviews, recent reading and your plan on this device? This cannot be undone.")) return;
    if (!progressActions.reset()) {
      setMessage("Could not reset study progress. Check browser storage and try again. Your progress is unchanged.");
      return;
    }
    clearChecks();
    refresh();
    setMessage("Study progress reset.");
  }

  return (
    <section className="mt-8 border-t border-line pt-6 text-sm text-fg-muted">
      <h2 className="mb-2 font-semibold tracking-[-0.02em] text-fg">Study data</h2>
      <p>Your progress stays in this browser. Backups cover your plan, lessons, reading history, activity, reviews and pattern stats. Arena bests, roadmap steps, saved stories, designs and your generated job plan are stored separately in this browser.</p>
      {unsaved && <p role="alert" className="mt-2 text-warn">Progress is only in this tab. Export a backup before leaving.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={download}><Download size={14} /> Export progress</Button>
        <Button size="sm" variant="secondary" onClick={() => input.current?.click()}><Upload size={14} /> Import</Button>
        <input hidden ref={input} aria-label="Progress backup" type="file" accept=".json,application/json" onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void restore(file);
        }} />
        <Button size="sm" variant="ghost" className="text-danger" onClick={reset}>Reset</Button>
      </div>
      <p className="mt-2" role="status">{message}</p>
    </section>
  );
}
