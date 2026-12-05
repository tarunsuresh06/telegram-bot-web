"use client";

import { XIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

export type FlashItem = { kind: "ok" | "error"; text: string };

/** A banner like the old panel's flash messages. */
export function Banner({ kind, text, onDismiss }: FlashItem & { onDismiss?: () => void }) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-center justify-between gap-3 rounded-md border px-4 py-3 text-[0.92rem] font-medium",
        kind === "ok" ? "border-ok-border bg-ok-bg text-emerald-100" : "border-danger-border bg-danger-bg text-red-100",
      )}
    >
      <span className="copy-text">{text}</span>
      {onDismiss ? (
        <button
          type="button"
          aria-label="Dismiss"
          onClick={onDismiss}
          className="rounded-sm p-1 opacity-70 hover:bg-white/10 hover:opacity-100"
        >
          <XIcon className="size-4" />
        </button>
      ) : null}
    </div>
  );
}

/**
 * Shows the messages a Server Action left in the `flash` cookie, then clears
 * the cookie so they appear once. Remount it (with `key`) when the list changes.
 */
export function FlashList({ items }: { items: FlashItem[] }) {
  const [visible, setVisible] = useState(items);

  useEffect(() => {
    if (items.length) document.cookie = "flash=; Max-Age=0; path=/; SameSite=Lax";
  }, [items]);

  if (!visible.length) return null;
  return (
    <div className="mb-5 flex flex-col gap-2.5">
      {visible.map((item, index) => (
        <Banner key={index} {...item} onDismiss={() => setVisible((all) => all.filter((_, at) => at !== index))} />
      ))}
    </div>
  );
}

/** The error a form's Server Action returned, shown at the top of that form. */
export function FormError({ error }: { error?: string }) {
  const [shown, setShown] = useState(true);
  if (!error || !shown) return null;
  return (
    <div className="mb-4">
      <Banner kind="error" text={error} onDismiss={() => setShown(false)} />
    </div>
  );
}
