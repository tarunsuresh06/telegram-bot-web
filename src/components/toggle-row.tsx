"use client";

import { useId } from "react";

import { Switch } from "@/components/ui/switch";

/**
 * The old panel's switch row. The Switch posts `name=1` when on and nothing
 * when off, like the checkbox it replaces.
 */
export function ToggleRow({
  name = "is_active",
  label,
  help,
  defaultChecked,
}: {
  name?: string;
  label: string;
  help: string;
  defaultChecked: boolean;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className="mt-4 flex cursor-pointer items-center justify-between gap-3.5 rounded-sm border border-border bg-black px-3.5 py-3"
    >
      <div>
        <div className="font-semibold text-white">{label}</div>
        <div className="text-[0.8rem] text-muted-foreground">{help}</div>
      </div>
      <Switch id={id} name={name} value="1" defaultChecked={defaultChecked} />
    </label>
  );
}
