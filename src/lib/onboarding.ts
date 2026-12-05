import "server-only";

import { ONBOARDING_STEPS, PLACEHOLDER_GROUP_IDS, type OnboardingStep } from "./constants";
import { listMessages } from "./data/messages";
import { listAllPlans } from "./data/plans";
import { onboardingState, setOnboardingStep } from "./data/settings";
import { listUpiAccounts } from "./data/upi";
import { pyStrip } from "./py";

/** _onboarding_gap: the first step that still blocks opening the shop, or null. */
export async function onboardingGap(): Promise<OnboardingStep | null> {
  const messages = await listMessages();
  if (!pyStrip(messages.welcome) || !pyStrip(messages.short_info)) return "messages";
  const accounts = await listUpiAccounts();
  if (!accounts.some((account) => account.isActive && pyStrip(account.upiId))) return "upi";
  const plans = await listAllPlans();
  const usable = plans.some(
    (plan) => plan.isActive && plan.groupChatId !== null && !PLACEHOLDER_GROUP_IDS.has(plan.groupChatId),
  );
  return usable ? null : "plan";
}

/** _adjacent_step */
export function adjacentStep(step: OnboardingStep, direction: -1 | 1): OnboardingStep {
  const index = ONBOARDING_STEPS.indexOf(step);
  const next = Math.min(Math.max((index < 0 ? 0 : index) + direction, 0), ONBOARDING_STEPS.length - 1);
  return ONBOARDING_STEPS[next];
}

/** The wizard step to show, resetting a step the wizard does not know to the first one. */
export async function currentStep(): Promise<OnboardingStep> {
  const { step } = await onboardingState();
  if (step !== "done") return step;
  await setOnboardingStep("messages");
  return "messages";
}
