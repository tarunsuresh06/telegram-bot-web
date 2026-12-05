import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** One labelled form field with optional help text, spaced like the old panel. */
export function Field({
  label,
  htmlFor,
  optional,
  help,
  aside,
  className,
  children,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  optional?: boolean;
  help?: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("mt-4 first:mt-0", className)}>
      <div className="flex items-center justify-between gap-2.5">
        <Label htmlFor={htmlFor} className="text-[0.88rem] font-semibold text-zinc-200">
          {label}
          {optional ? <Badge variant="neutral">Optional</Badge> : null}
        </Label>
        {aside}
      </div>
      <div className="mt-1.5">{children}</div>
      {help ? <p className="mt-1.5 text-[0.83rem] text-subtle-foreground">{help}</p> : null}
    </div>
  );
}
