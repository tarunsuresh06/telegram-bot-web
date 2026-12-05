"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";

/** A password box with the old panel's Show/Hide button. */
export function PasswordInput(props: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="relative mt-1.5">
      <Input {...props} type={revealed ? "text" : "password"} className="pr-16" />
      <button
        type="button"
        aria-pressed={revealed}
        onClick={() => setRevealed((value) => !value)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-[6px] px-2 py-1 text-[0.78rem] font-semibold text-subtle-foreground hover:bg-muted hover:text-white"
      >
        {revealed ? "Hide" : "Show"}
      </button>
    </div>
  );
}
