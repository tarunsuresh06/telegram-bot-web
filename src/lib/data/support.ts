import "server-only";

import { backendShop } from "@/lib/backend-client";
import type { SupportCategory } from "./types";

export const listSupportCategories = () => backendShop<SupportCategory[]>("support/categories");

export function createSupportCategory(name: string, actor: number) {
  return backendShop<SupportCategory>("support/categories", "POST", actor, { name });
}

export function updateSupportCategory(id: number, name: string, isActive: boolean, actor: number) {
  return backendShop<SupportCategory>(`support/categories/${id}`, "PUT", actor, { name, isActive });
}

export function deleteSupportCategory(id: number, actor: number) {
  return backendShop<void>(`support/categories/${id}`, "DELETE", actor);
}
