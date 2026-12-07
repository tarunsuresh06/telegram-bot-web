import "server-only";

import { ONBOARDING_STEPS, type OnboardingStep } from "./constants";
import { onboardingState, setOnboardingStep } from "./data/settings";

/** _adjacent_step */
export function adjacentStep(step: OnboardingStep, direction: -1 | 1): OnboardingStep {
  const index = ONBOARDING_STEPS.indexOf(step);
  const next = Math.min(Math.max((index < 0 ? 0 : index) + direction, 0), ONBOARDING_STEPS.length - 1);
  return ONBOARDING_STEPS[next];
}

/** The wizard step to show, resetting a step the wizard does not know to the first one. */
export async function currentStep(actor: number): Promise<OnboardingStep> {
  const { step } = await onboardingState();
  if (step !== "done") return step;
  await setOnboardingStep("messages", actor);
  return "messages";
}
