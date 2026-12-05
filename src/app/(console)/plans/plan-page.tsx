import Link from "next/link";

import { ConfirmSubmit } from "@/components/confirm-submit";
import { Flash } from "@/components/flash";
import { PageHead, Panel } from "@/components/page-head";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/lib/action-state";
import { listJoinedGroups } from "@/lib/data/groups";
import type { Plan } from "@/lib/data/types";
import { env } from "@/lib/env";
import type { PostedPlan } from "@/lib/forms";
import { removePlan } from "./actions";
import { PlanForm } from "./plan-form";

/** plan_form.html, for both a new plan and an existing one. */
export async function PlanPage({
  plan,
  saved,
  save,
}: {
  plan: Plan | null;
  saved: PostedPlan;
  save: (previous: FormState<PostedPlan>, form: FormData) => Promise<FormState<PostedPlan>>;
}) {
  const groups = await listJoinedGroups();
  return (
    <>
      <Flash />
      <PageHead
        title={plan ? `Edit ${plan.name}` : "Add plan"}
        help="The price shown to buyers and admins is always this price, including people who opened the plan before the change. Changing the group does not replace an invite that was already sent."
        actions={
          <Button variant="secondary" size="sm" asChild>
            <Link href="/plans">Back to plans</Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-[18px]">
        <PlanForm save={save} saved={saved} groups={groups} botUsername={env().botUsername} />
        {plan ? (
          <Panel className="border-danger-border bg-[linear-gradient(180deg,rgba(239,68,68,0.05),var(--card)_70%)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[0.98rem] font-semibold">Delete this plan</h3>
                <p className="mt-1 text-[0.9rem] text-subtle-foreground">Only plans with no recorded payments can be deleted.</p>
              </div>
              <form action={removePlan.bind(null, plan.id)}>
                <ConfirmSubmit variant="destructive" question="Delete this plan?">
                  Delete plan
                </ConfirmSubmit>
              </form>
            </div>
          </Panel>
        ) : null}
      </div>
    </>
  );
}
