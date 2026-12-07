import "server-only";

import { backendShop } from "@/lib/backend-client";
import type { Group } from "./types";

export function listGroups(): Promise<Group[]> {
  return backendShop("groups");
}

export function listJoinedGroups(): Promise<Group[]> {
  return backendShop("groups?joined=true");
}

export function getGroupByChatId(chatId: number): Promise<Group | null> {
  return backendShop(`groups/by-chat-id/${chatId}`);
}

export function renameGroup(groupId: number, title: string, actor: number): Promise<void> {
  return backendShop(`groups/${groupId}`, "PATCH", actor, { title });
}
