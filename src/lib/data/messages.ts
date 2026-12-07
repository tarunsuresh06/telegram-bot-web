import "server-only";

import { backendShop } from "@/lib/backend-client";
import type { MessageKey } from "@/lib/constants";

export function listMessages(): Promise<Record<MessageKey, string>> {
  return backendShop("shop/messages");
}

export function saveMessages(bodies: Partial<Record<MessageKey, string>>, actor: number): Promise<void> {
  return backendShop("shop/messages", "PATCH", actor, bodies);
}
