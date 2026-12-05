import { SendIcon } from "lucide-react";

export function BrandIcon() {
  return (
    <span aria-hidden className="grid size-[34px] shrink-0 place-items-center rounded-[9px] border border-input bg-muted text-white">
      <SendIcon className="size-[18px]" />
    </span>
  );
}

export function Brand({ sub }: { sub: string }) {
  return (
    <span className="flex items-center gap-[11px]">
      <BrandIcon />
      <span className="flex min-w-0 flex-col">
        <span className="text-[0.95rem] font-bold tracking-[-0.01em] text-white">Payment Bot</span>
        <span className="text-[0.74rem] text-muted-foreground">{sub}</span>
      </span>
    </span>
  );
}
