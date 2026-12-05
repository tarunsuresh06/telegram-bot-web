"use client";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** A thumbnail that opens the full image in a lightbox. */
export function ZoomImage({
  src,
  alt,
  title = "Click to enlarge",
  className,
  imageClassName,
}: {
  src: string;
  alt: string;
  title?: string;
  className?: string;
  imageClassName?: string;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" title={title} className={cn("block cursor-zoom-in overflow-hidden", className)}>
          {/* Images come from the gated /media routes, which next/image cannot fetch. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} className={cn("size-full object-contain", imageClassName)} />
        </button>
      </DialogTrigger>
      <DialogContent className="w-auto max-w-[min(92vw,900px)] border-input bg-black p-3 sm:max-w-[min(92vw,900px)]">
        <DialogTitle className="sr-only">Image preview</DialogTitle>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Expanded preview" className="max-h-[82vh] w-auto rounded-sm object-contain" />
      </DialogContent>
    </Dialog>
  );
}
