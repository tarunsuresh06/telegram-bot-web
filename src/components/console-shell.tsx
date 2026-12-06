"use client";

import {
  ImageIcon,
  LayoutDashboardIcon,
  LifeBuoyIcon,
  LockIcon,
  MenuIcon,
  MessageSquareIcon,
  QrCodeIcon,
  Settings2Icon,
  UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { logout } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Brand, BrandIcon } from "./brand";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; active: (path: string) => boolean };

const SECTIONS: { label: string; items: NavItem[] }[] = [
  {
    label: "Storefront",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboardIcon, active: (path) => path === "/" },
      { href: "/content", label: "Content archive", icon: ImageIcon, active: (path) => path === "/content" },
      { href: "/messages", label: "Messages", icon: MessageSquareIcon, active: (path) => path === "/messages" },
      { href: "/plans", label: "Plans", icon: Settings2Icon, active: (path) => path === "/plans" || path.startsWith("/plans/") },
      { href: "/upi", label: "UPI", icon: QrCodeIcon, active: (path) => path === "/upi" || path.startsWith("/upi/") },
      { href: "/proofs", label: "Proofs", icon: ImageIcon, active: (path) => path === "/proofs" },
    ],
  },
  {
    label: "Support",
    items: [
      { href: "/support", label: "Tickets", icon: LifeBuoyIcon, active: (path) => path === "/support" || path.startsWith("/support/") },
    ],
  },
  {
    label: "Access",
    items: [
      { href: "/staff", label: "Staff", icon: UsersIcon, active: (path) => path === "/staff" },
      { href: "/account", label: "Password", icon: LockIcon, active: (path) => path === "/account" },
    ],
  },
];

function SidebarBody({ username, onNavigate }: { username: string; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <div className="flex h-full flex-col px-3.5 py-[18px]">
      <Link href="/" onClick={onNavigate} className="mb-3.5 border-b border-border px-2.5 pt-1.5 pb-4 text-white no-underline">
        <Brand sub="Admin Console" />
      </Link>
      <nav className="flex flex-1 flex-col gap-[3px] overflow-y-auto">
        {SECTIONS.map((section) => (
          <div key={section.label} className="flex flex-col gap-[3px]">
            <div className="px-3 pt-2.5 pb-1.5 text-[0.7rem] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
              {section.label}
            </div>
            {section.items.map(({ href, label, icon: Icon, active }) => {
              const current = active(path);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onNavigate}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-[9px] border border-transparent px-3 py-[9px] text-[0.91rem] font-medium text-subtle-foreground no-underline transition-colors hover:bg-white/5 hover:text-white",
                    current && "border-input bg-accent font-semibold text-white",
                  )}
                >
                  <Icon className={cn("size-[17px] shrink-0 opacity-80", current && "opacity-100")} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-2.5 border-t border-border pt-3.5">
        <div className="flex items-center gap-2.5 rounded-[9px] border border-border bg-card px-2.5 py-2">
          <div className="grid size-[30px] shrink-0 place-items-center rounded-sm border border-input bg-neutral-900 text-[0.85rem] font-bold text-white uppercase">
            {username.slice(0, 1)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[0.86rem] font-semibold text-white">{username}</div>
            <div className="text-[0.72rem] text-muted-foreground">Signed in</div>
          </div>
        </div>
        <form action={logout}>
          <Button variant="secondary" size="sm" type="submit" className="w-full">
            Log out {username}
          </Button>
        </form>
      </div>
    </div>
  );
}

/** The signed-in layout: a 244px sidebar, which becomes a drawer at 860px and below. */
export function ConsoleShell({ username, children }: { username: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid min-h-screen bg-black nav:grid-cols-[244px_minmax(0,1fr)]">
      <aside aria-label="Primary navigation" className="sticky top-0 hidden h-screen border-r border-border bg-sidebar nav:block">
        <SidebarBody username={username} />
      </aside>
      <div className="flex min-w-0 flex-col">
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-sidebar px-4 py-3 nav:hidden">
          <Link href="/" className="flex items-center gap-2.5 text-[0.95rem] font-bold text-white no-underline">
            <BrandIcon />
            <span>Payment Bot</span>
          </Link>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="secondary" size="icon" aria-label="Toggle navigation">
                <MenuIcon className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[260px] border-border bg-sidebar p-0 sm:max-w-[260px]" showCloseButton={false}>
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SidebarBody username={username} onNavigate={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
        </div>
        <main className="mx-auto w-full max-w-[1120px] px-7 pt-[30px] pb-16 max-nav:px-4 max-nav:pt-5 max-nav:pb-12">{children}</main>
      </div>
    </div>
  );
}
