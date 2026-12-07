import "server-only";

import { backendShop } from "@/lib/backend-client";
import type { Plan } from "./types";

export type PlanInput = {
  name: string;
  description: string;
  priceInr: number;
  groupChatId: number;
  groupTitle: string;
  sortOrder: number;
  isActive: boolean;
};

export function listAllPlans(): Promise<Plan[]> {
  return backendShop("plans");
}

export function getPlan(planId: number): Promise<Plan | null> {
  if (!Number.isInteger(planId) || planId < 1 || planId > 2_147_483_647) return Promise.resolve(null);
  return backendShop(`plans/${planId}`);
}

export function createPlan(input: PlanInput, actor: number): Promise<Plan> {
  return backendShop("plans", "POST", actor, input);
}

export function updatePlan(planId: number, input: PlanInput, actor: number): Promise<Plan> {
  return backendShop(`plans/${planId}`, "PUT", actor, input);
}

export function deletePlan(planId: number, actor: number): Promise<string> {
  return backendShop(`plans/${planId}`, "DELETE", actor);
}
