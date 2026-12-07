import "server-only";
import { backendShop } from "@/lib/backend-client";
import type { OnboardingStep } from "@/lib/constants";
import type { Settings } from "./types";

type ShopConfig = Settings & { onboardingComplete: boolean; onboardingStep: OnboardingState["step"] };

export async function getSettings(): Promise<Settings> {
  const { welcomeMessage, shortInfo, upiId, upiQrPath } = await backendShop<ShopConfig>("shop/config");
  return { welcomeMessage, shortInfo, upiId, upiQrPath };
}

export type OnboardingState = { complete: boolean; step: OnboardingStep | "done" };

export async function onboardingState(): Promise<OnboardingState> {
  const config = await backendShop<ShopConfig>("shop/config");
  return { complete: config.onboardingComplete, step: config.onboardingStep };
}

export async function shopIsOpen(): Promise<boolean> {
  return (await onboardingState()).complete;
}

export function setOnboardingStep(step: OnboardingStep, actor: number): Promise<void> {
  return backendShop("shop/config", "PATCH", actor, { step });
}

export function completeOnboarding(actor: number): Promise<OnboardingStep | null> {
  return backendShop("shop/config/open", "POST", actor);
}

export const ticketAutoCloseDays = () => backendShop<number>("support/inactivity");

export function setTicketAutoCloseDays(days: number, actor: number) {
  return backendShop<void>("support/inactivity", "PUT", actor, { days });
}
