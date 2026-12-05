"use client";

import { UploadIcon } from "lucide-react";
import { useState } from "react";

import { IMAGE_ACCEPT } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** A file input styled as the old panel's drop zone, with a preview of the chosen image. */
export function DropZone({
  id,
  name,
  title,
  sub = "PNG, JPEG, GIF, or WebP. Up to 5 MB.",
  required,
}: {
  id: string;
  name: string;
  title: string;
  sub?: string;
  required?: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const [chosen, setChosen] = useState<{ name: string; url: string | null } | null>(null);

  function show(file: File | undefined) {
    if (!file) return setChosen(null);
    if (!file.type.startsWith("image/")) return setChosen({ name: file.name, url: null });
    const reader = new FileReader();
    reader.onload = () => setChosen({ name: file.name, url: typeof reader.result === "string" ? reader.result : null });
    reader.readAsDataURL(file);
  }

  return (
    <div
      className={cn(
        "relative mt-2 cursor-pointer rounded-md border-[1.5px] border-dashed border-input bg-black px-4 py-5 text-center transition-colors hover:border-primary hover:bg-white/[0.03]",
        dragging && "border-primary bg-white/[0.03]",
      )}
      onDragEnter={() => setDragging(true)}
      onDragOver={() => setDragging(true)}
      onDragLeave={() => setDragging(false)}
      onDrop={() => setDragging(false)}
    >
      <input
        id={id}
        name={name}
        type="file"
        accept={IMAGE_ACCEPT}
        required={required}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        onChange={(event) => show(event.currentTarget.files?.[0])}
      />
      <UploadIcon className="mx-auto mb-1.5 size-6 text-zinc-200" aria-hidden />
      <div className="text-[0.92rem] font-semibold text-white">{title}</div>
      <div className="mt-0.5 text-[0.8rem] text-muted-foreground">{sub}</div>
      {chosen ? (
        <div className="mt-3 flex items-center justify-center gap-2.5">
          {chosen.url ? (
            // A data: URL preview of a local file; next/image does not apply.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={chosen.url} alt="Selected image preview" className="size-14 rounded-sm border border-input object-cover" />
          ) : null}
          <span className="font-mono text-[0.85rem]">{chosen.name}</span>
        </div>
      ) : null}
    </div>
  );
}
