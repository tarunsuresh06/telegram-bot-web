import "server-only";
import { eq } from "drizzle-orm";

import { DEFAULT_TICKET_AUTO_CLOSE_DAYS, MAX_TICKET_AUTO_CLOSE_DAYS, ONBOARDING_STEPS, type OnboardingStep } from "@/lib/constants";
import { db, type Conn } from "@/lib/db/client";
import { settings } from "@/lib/db/schema";
import { UserError } from "./errors";
import type { Settings } from "./types";

const ROW = eq(settings.id, 1);

export async function getSettings(conn: Conn = db()): Promise<Settings> {
  const [row] = await conn.select().from(settings).where(ROW);
  if (!row) return { welcomeMessage: "", shortInfo: "", upiId: "", upiQrPath: null };
  return {
    welcomeMessage: row.welcomeMessage,
    shortInfo: row.shortInfo,
    upiId: row.upiId,
    upiQrPath: row.upiQrPath,
  };
}

export type OnboardingState = { complete: boolean; step: OnboardingStep | "done" };

export async function onboardingState(conn: Conn = db()): Promise<OnboardingState> {
  const [row] = await conn
    .select({ complete: settings.onboardingComplete, step: settings.onboardingStep })
    .from(settings)
    .where(ROW);
  if (!row) return { complete: false, step: "messages" };
  let step = row.step || "messages";
  if (step !== "done" && !(ONBOARDING_STEPS as readonly string[]).includes(step)) step = "messages";
  return { complete: Boolean(row.complete), step: step as OnboardingStep | "done" };
}

export async function shopIsOpen(): Promise<boolean> {
  return (await onboardingState()).complete;
}

export async function setOnboardingStep(step: OnboardingStep): Promise<void> {
  if (!ONBOARDING_STEPS.includes(step)) throw new Error(step);
  await db().update(settings).set({ onboardingStep: step, onboardingComplete: 0 }).where(ROW);
}

export async function completeOnboarding(): Promise<void> {
  await db().update(settings).set({ onboardingComplete: 1, onboardingStep: "done" }).where(ROW);
}

export async function ticketAutoCloseDays(conn: Conn = db()): Promise<number> {
  const [row] = await conn.select({ days: settings.ticketAutoCloseDays }).from(settings).where(ROW);
  const days = row?.days;
  if (days === null || days === undefined) return DEFAULT_TICKET_AUTO_CLOSE_DAYS;
  if (days < 0 || days > MAX_TICKET_AUTO_CLOSE_DAYS) return DEFAULT_TICKET_AUTO_CLOSE_DAYS;
  return days;
}

export async function setTicketAutoCloseDays(days: number): Promise<void> {
  if (days < 0 || days > MAX_TICKET_AUTO_CLOSE_DAYS) {
    throw new UserError(`Auto-close must be from 0 to ${MAX_TICKET_AUTO_CLOSE_DAYS} days. Use 0 to turn it off.`);
  }
  await db().update(settings).set({ ticketAutoCloseDays: days }).where(ROW);
}
