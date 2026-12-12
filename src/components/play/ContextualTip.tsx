"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Lightbulb, X } from "@phosphor-icons/react";

export function ContextualTip({
  storageKey,
  title,
  children,
}: {
  storageKey: string;
  title: string;
  children: ReactNode;
}) {
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      setDismissed(false);
    }
  }, [storageKey]);

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // The tip is still dismissed for this view if storage is unavailable.
    }
  }

  if (dismissed) return null;
  return (
    <aside className="context-tip" aria-label={title}>
      <Lightbulb weight="fill" aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <p>{children}</p>
      </div>
      <button
        type="button"
        className="icon"
        aria-label="Dismiss tip"
        onClick={dismiss}
      >
        <X />
      </button>
    </aside>
  );
}
