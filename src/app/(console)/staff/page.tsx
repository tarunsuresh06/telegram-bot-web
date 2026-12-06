import type { Metadata } from "next";

import { Flash } from "@/components/flash";
import { PageHead } from "@/components/page-head";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { gate } from "@/lib/auth/gate";
import { listStaff } from "@/lib/data/staff";
import { removeStaff } from "./actions";
import { StaffForm } from "./staff-form";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage() {
  const staff = await gate("console");
  const accounts = await listStaff();
  return (
    <>
      <Flash />
      <PageHead
        title="Staff"
        help="Anyone listed here can change content. This page does not change who can approve payments in Telegram."
      />
      <div className="grid items-start gap-5 wide:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-[22px] pt-[18px] pb-3.5">
            <h2 className="text-[1.1rem] font-semibold">Staff accounts</h2>
            <Badge variant="neutral">{accounts.length} total</Badge>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Username</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((account) => (
                <TableRow key={account.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div className="grid size-[30px] shrink-0 place-items-center rounded-sm border border-input bg-neutral-900 text-[0.85rem] font-bold uppercase">
                        {account.username.slice(0, 1)}
                      </div>
                      <div>
                        <strong>{account.username}</strong><span className="ml-2 text-muted-foreground">ID {account.id}</span>
                        {account.id === staff.id ? (
                          <Badge variant="ok" className="ml-1.5">
                            You
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {account.id !== staff.id ? (
                      <form action={removeStaff.bind(null, account.id)} className="inline-block">
                        <Button variant="destructive" size="sm" type="submit">
                          Remove
                        </Button>
                      </form>
                    ) : (
                      <span className="text-[0.82rem] text-muted-foreground">Active session</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
        <StaffForm />
      </div>
    </>
  );
}
