"use client";

import { useDesigns } from "./store";
import Editor from "./Editor";

/** Loads saved designs from this browser, then mounts the editor for the open one. */
export default function DesignStudio() {
  const store = useDesigns();
  if (!store) {
    return (
      <div className="flex flex-col lg:h-[calc(100dvh-3.5rem)]" aria-busy="true">
        <div className="flex h-12 shrink-0 items-center border-b border-line px-4">
          <h1 className="text-[13px] font-semibold tracking-[-0.01em] text-fg">Design canvas</h1>
        </div>
        <div className="grid min-h-[60dvh] flex-1 place-items-center">
          <p className="text-[13px] text-fg-subtle" role="status">Loading your designs…</p>
        </div>
      </div>
    );
  }
  const active = store.designs.find((d) => d.id === store.activeId) ?? store.designs[0];
  return <Editor key={active.id} initial={active} designs={store.designs} saveFailed={store.saveFailed} />;
}
