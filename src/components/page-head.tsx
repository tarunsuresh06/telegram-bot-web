import { cn } from "@/lib/utils";

/** The title block at the top of each console page. */
export function PageHead({ title, help, actions }: { title: string; help?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-[68ch]">
        <h1 className="mb-1.5 text-[1.65rem] font-bold">{title}</h1>
        {help ? <p className="text-[0.9rem] text-subtle-foreground">{help}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}

/** A grey notice box. */
export function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-[18px] rounded-md border border-input bg-card px-4 py-3 text-[0.88rem] text-subtle-foreground">{children}</div>
  );
}

/** A heading row inside a card, with a bottom border. */
export function CardHead({ title, icon, children }: { title: React.ReactNode; icon?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
      <div className="flex items-center gap-2.5">
        {icon ? (
          <span className="grid size-[30px] place-items-center rounded-sm border border-input bg-muted text-zinc-200 [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
        <h2 className="text-[1.1rem] font-semibold">{title}</h2>
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

/** The bottom row of a form card, holding its buttons. */
export function CardFooterRow({ children }: { children: React.ReactNode }) {
  return <div className="mt-[18px] flex flex-wrap items-center gap-2.5 border-t border-border pt-3.5">{children}</div>;
}

/** A card with the old panel's padding (20px 22px). */
export function Panel({ className = "", children, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      {...props}
      className={cn(
        "rounded-lg border border-border bg-card px-[22px] py-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] max-[520px]:p-4",
        className,
      )}
    >
      {children}
    </section>
  );
}
