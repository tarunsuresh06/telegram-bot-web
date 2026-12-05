import { Badge } from "@/components/ui/badge";
import type { UpiUsage } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { ZoomImage } from "./zoom-image";

export function KpiCard({ label, value, sub }: { label: string; value: React.ReactNode; sub: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-border bg-card px-4 py-[15px]">
      <span className="text-[0.76rem] font-semibold tracking-[0.06em] text-muted-foreground uppercase">{label}</span>
      <span className="text-[1.45rem] font-bold text-white tabular-nums">{value}</span>
      <span className="text-[0.82rem] text-subtle-foreground">{sub}</span>
    </div>
  );
}

/** A dark inset box, like the old panel's .message-item. */
export function Inset({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("rounded-sm border border-border bg-black px-3.5 py-3", className)}>{children}</div>;
}

export function InsetLabel({ children }: { children: React.ReactNode }) {
  return <div className="mb-1 text-[0.74rem] font-semibold tracking-[0.06em] text-muted-foreground uppercase">{children}</div>;
}

/** Text as the bot sends it: line breaks kept. */
export function Copy({ className, children }: { className?: string; children: React.ReactNode }) {
  return <p className={cn("copy-text text-[0.91rem] text-foreground", className)}>{children}</p>;
}

export function Quiet({ className, children }: { className?: string; children: React.ReactNode }) {
  return <p className={cn("text-[0.9rem] text-muted-foreground", className)}>{children}</p>;
}

/** A QR code on a white frame, opening larger on click. */
export function QrFrame({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <ZoomImage
      src={src}
      alt={alt}
      title="Click to enlarge QR"
      className={cn("mt-3.5 inline-flex rounded-md border border-input bg-white p-2.5", className)}
      imageClassName="size-[170px]"
    />
  );
}

/** A proof thumbnail with its position. */
export function ThumbTile({ src, alt, position, title }: { src: string; alt: string; position?: number; title?: string }) {
  return (
    <div className="relative">
      <ZoomImage
        src={src}
        alt={alt}
        title={title}
        className="aspect-[4/5] w-full rounded-[10px] border border-border bg-black"
        imageClassName="object-cover transition-transform duration-200 hover:scale-[1.03]"
      />
      {position !== undefined ? (
        <span className="pointer-events-none absolute top-[7px] left-[7px] rounded-full border border-input bg-black/85 px-[7px] py-0.5 text-[0.72rem] font-semibold text-white">
          #{position}
        </span>
      ) : null}
    </div>
  );
}

export function ActiveBadge({ active, off = "Off" }: { active: boolean; off?: string }) {
  return active ? <Badge variant="ok">Active</Badge> : <Badge variant="off">{off}</Badge>;
}

/** "3 of 10 in the last 24 hours", or "3 in the last 24 hours" with no limit. */
export function usageText({ account, usedIn24h }: UpiUsage): string {
  return account.dailyPaymentLimit !== null
    ? `${usedIn24h} of ${account.dailyPaymentLimit} in the last 24 hours`
    : `${usedIn24h} in the last 24 hours`;
}

export function atLimit({ account, usedIn24h }: UpiUsage): boolean {
  return account.dailyPaymentLimit !== null && usedIn24h >= account.dailyPaymentLimit;
}
