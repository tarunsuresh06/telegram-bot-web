import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { gate } from "@/lib/auth/gate";
import { getGroupByChatId } from "@/lib/data/groups";
import { getPlan } from "@/lib/data/plans";
import { routeId } from "@/lib/route-id";
import { editPlan } from "../actions";
import { PlanPage } from "../plan-page";

export async function generateMetadata({ params }: PageProps<"/plans/[id]">): Promise<Metadata> {
  await gate("console");
  const { id } = await params;
  const plan = /^[0-9]+$/.test(id) ? await getPlan(Number(id)) : null;
  return { title: plan ? `Edit ${plan.name}` : "Plan" };
}

export default async function EditPlanPage({ params }: PageProps<"/plans/[id]">) {
  await gate("console");
  const plan = await getPlan(routeId((await params).id));
  if (!plan) notFound();
  const group = plan.groupChatId !== null ? await getGroupByChatId(plan.groupChatId) : null;
  return (
    <PlanPage
      plan={plan}
      save={editPlan.bind(null, plan.id)}
      saved={{
        name: plan.name,
        description: plan.description,
        priceInr: String(plan.priceInr),
        groupChatId: plan.groupChatId === null ? "" : String(plan.groupChatId),
        groupTitle: group?.title ?? "",
        sortOrder: String(plan.sortOrder),
        isActive: plan.isActive,
      }}
    />
  );
}
