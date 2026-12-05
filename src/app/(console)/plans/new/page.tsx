import type { Metadata } from "next";

import { gate } from "@/lib/auth/gate";
import { listAllPlans } from "@/lib/data/plans";
import { addPlan } from "../actions";
import { PlanPage } from "../plan-page";

export const metadata: Metadata = { title: "Add plan" };

export default async function NewPlanPage() {
  await gate("console");
  const plans = await listAllPlans();
  const nextSort = Math.max(0, ...plans.map((plan) => plan.sortOrder)) + 1;
  return (
    <PlanPage
      plan={null}
      save={addPlan}
      saved={{ name: "", description: "", priceInr: "", groupChatId: "", groupTitle: "", sortOrder: String(nextSort), isActive: true }}
    />
  );
}
