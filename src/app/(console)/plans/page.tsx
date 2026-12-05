import type { Metadata } from "next";
import Link from "next/link";

import { ConfirmSubmit } from "@/components/confirm-submit";
import { ActiveBadge, Quiet } from "@/components/display";
import { Flash } from "@/components/flash";
import { Notice, PageHead } from "@/components/page-head";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { gate } from "@/lib/auth/gate";
import { PLACEHOLDER_GROUP_IDS } from "@/lib/constants";
import { listAllPlans } from "@/lib/data/plans";
import { removePlan } from "./actions";

export const metadata: Metadata = { title: "Plans" };

export default async function PlansPage() {
  await gate("console");
  const plans = await listAllPlans();
  return (
    <>
      <Flash />
      <PageHead
        title="Plans"
        help="Configure pricing tiers, Telegram group targets, and display order."
        actions={
          <Button asChild>
            <Link href="/plans/new">Add plan</Link>
          </Button>
        }
      />
      <Notice>
        Delete removes a plan that has no payments. If someone has already paid, turn off Active on the plan instead. That hides it
        from new buyers and keeps the existing invite.
      </Notice>
      <section className="overflow-hidden rounded-lg border border-border bg-card">
        {plans.length ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Group</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {plans.map((plan) => (
                <TableRow key={plan.id}>
                  <TableCell className="max-w-[340px]">
                    <Link href={`/plans/${plan.id}`} className="font-semibold text-white no-underline hover:underline">
                      {plan.name}
                    </Link>
                    {plan.description ? (
                      <div className="mt-0.5 text-[0.84rem] text-muted-foreground">{plan.description}</div>
                    ) : null}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <strong>₹{plan.priceInr}</strong>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="font-mono text-[0.88em]">{plan.groupChatId ?? "Not set"}</span>{" "}
                    {plan.groupChatId !== null && PLACEHOLDER_GROUP_IDS.has(plan.groupChatId) ? (
                      <Badge variant="warn">Placeholder</Badge>
                    ) : null}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <Badge variant="neutral">#{plan.sortOrder}</Badge>
                  </TableCell>
                  <TableCell>
                    <ActiveBadge active={plan.isActive} off="Disabled" />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <Button variant="secondary" size="sm" asChild>
                        <Link href={`/plans/${plan.id}`}>Edit</Link>
                      </Button>
                      <form action={removePlan.bind(null, plan.id)}>
                        <ConfirmSubmit variant="destructive" size="sm" question="Delete this plan?">
                          Delete
                        </ConfirmSubmit>
                      </form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="p-7 text-center">
            <Quiet>No plans yet.</Quiet>
            <Button asChild className="mt-3.5">
              <Link href="/plans/new">Add your first plan</Link>
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
