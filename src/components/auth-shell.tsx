import { logout } from "@/app/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { StaffAccount } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";
import { Flash } from "./flash";

/** The centred layout of the login, setup and onboarding pages. */
export function AuthShell({
  wide = false,
  staff,
  children,
}: {
  wide?: boolean;
  staff?: StaffAccount;
  children: React.ReactNode;
}) {
  return (
    <div className="auth-glow flex min-h-screen flex-col items-center px-5 pt-9 pb-14 max-sm:px-3.5 max-sm:pt-[22px] max-sm:pb-11">
      <div className={cn("my-auto w-full", wide ? "max-w-[740px]" : "max-w-[430px]")}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3.5">
          <Brand sub={wide ? "Shop Onboarding" : "Content & Storefront Console"} />
          {staff ? (
            <div className="flex items-center gap-2.5">
              <Badge variant="neutral">{staff.username}</Badge>
              <form action={logout}>
                <Button variant="secondary" size="sm" type="submit">
                  Log out
                </Button>
              </form>
            </div>
          ) : null}
        </div>
        <Flash />
        {children}
      </div>
    </div>
  );
}

/** The heading block of an auth card. */
export function AuthHeader({ eyebrow, title, help }: { eyebrow: string; title: string; help: string }) {
  return (
    <div className="mb-[18px]">
      <div className="mb-2.5">
        <Badge variant="neutral">{eyebrow}</Badge>
      </div>
      <h1 className="mb-1.5 text-[1.5rem] font-bold">{title}</h1>
      <p className="text-[0.9rem] text-subtle-foreground">{help}</p>
    </div>
  );
}
