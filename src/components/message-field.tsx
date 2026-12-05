"use client";

import { useRef, useState } from "react";

import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Field } from "./field";

/**
 * A message textarea with the old panel's character counter (amber above 90%
 * of the limit) and chips that insert {plan} and {link} at the cursor.
 */
export function MessageField({
  name,
  label,
  help,
  defaultValue,
  maxChars,
  tokens = [],
  placeholder,
  rows,
  optional,
  required,
  className,
}: {
  name: string;
  label: string;
  help?: React.ReactNode;
  defaultValue: string;
  maxChars: number;
  tokens?: string[];
  placeholder?: string;
  rows?: number;
  optional?: boolean;
  required?: boolean;
  className?: string;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [length, setLength] = useState(() => [...defaultValue].length);
  const id = `msg-${name}`;

  function insert(token: string) {
    const element = area.current;
    if (!element) return;
    const start = element.selectionStart ?? 0;
    const end = element.selectionEnd ?? 0;
    element.value = element.value.slice(0, start) + token + element.value.slice(end);
    element.focus();
    element.selectionStart = element.selectionEnd = start + token.length;
    setLength([...element.value].length);
  }

  return (
    <Field
      label={label}
      htmlFor={id}
      help={help}
      optional={optional}
      className={className}
      aside={
        <span className={cn("text-[0.78rem] tabular-nums", length > maxChars * 0.9 ? "text-warn" : "text-muted-foreground")}>
          {length} / {maxChars}
        </span>
      }
    >
      <Textarea
        ref={area}
        id={id}
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        rows={rows}
        required={required}
        onInput={(event) => setLength([...event.currentTarget.value].length)}
      />
      {tokens.length ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {tokens.map((token) => (
            <button
              key={token}
              type="button"
              onClick={() => insert(token)}
              className="rounded-[6px] border border-input bg-muted px-2.5 py-0.5 font-mono text-[0.78rem] text-foreground hover:border-neutral-600 hover:bg-neutral-800 hover:text-white"
            >
              + {token}
            </button>
          ))}
        </div>
      ) : null}
    </Field>
  );
}
