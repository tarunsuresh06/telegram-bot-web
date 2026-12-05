import "server-only";

import { staffReplyForUser } from "@/lib/bot-texts";
import {
  claimPendingNotice,
  claimStaffDelivery,
  releaseStaffDelivery,
  restorePendingNotice,
} from "@/lib/data/tickets";
import { env } from "@/lib/env";

/** Sends a message as the bot. Throws when Telegram does not accept it. */
export async function sendTelegramMessage(chatId: number, text: string): Promise<void> {
  const { botToken } = env();
  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Telegram could not be reached.");
  }
  if (!response.ok) throw new Error(`Telegram rejected the message (${response.status}).`);
  const body = (await response.json().catch(() => null)) as { ok?: boolean } | null;
  if (!body?.ok) throw new Error("Telegram rejected the message.");
}

const canSend = () => Boolean(env().botToken);

/**
 * Sends a staff reply now. "later" means the bot's minute loop will send it,
 * because BOT_TOKEN is not set or Telegram refused it.
 */
export async function deliverStaffReply(messageId: number): Promise<"sent" | "later"> {
  if (!canSend()) return "later";
  const claimed = await claimStaffDelivery(messageId);
  if (!claimed) return "sent";
  try {
    await sendTelegramMessage(claimed.userId, staffReplyForUser(claimed.message.ticketId, claimed.message.message));
  } catch (error) {
    await releaseStaffDelivery(messageId);
    console.warn(`Support reply ${messageId} was left for the bot:`, error);
    return "later";
  }
  return "sent";
}

/** Sends a ticket's close notice now. False means the bot will send it. */
export async function deliverNotice(ticketId: number): Promise<boolean> {
  if (!canSend()) return false;
  const claimed = await claimPendingNotice(ticketId);
  if (!claimed) return true;
  try {
    await sendTelegramMessage(claimed.userId, claimed.text);
  } catch (error) {
    await restorePendingNotice(ticketId, claimed.text);
    console.warn(`Close notice for ticket ${ticketId} was left for the bot:`, error);
    return false;
  }
  return true;
}

export function warnWithoutToken(): void {
  if (!canSend()) console.warn("BOT_TOKEN is not set. The bot sends support replies when it is running.");
}
