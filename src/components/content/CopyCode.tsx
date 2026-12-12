"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui";

export default function CopyCode({ code }: { code: string }) {
  const [message, setMessage] = useState("Copy");
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Copied");
    } catch {
      setMessage("Copy failed");
    }
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setMessage("Copy"), 2200);
  }

  const Icon = message === "Copied" ? Check : Copy;
  return (
    <Button variant="ghost" size="sm" onClick={copy} aria-label={message === "Copy" ? "Copy code" : message}>
      <Icon className="size-3.5" aria-hidden />
      <span aria-live="polite">{message}</span>
    </Button>
  );
}
