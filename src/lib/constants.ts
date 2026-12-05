// Values shared with the bot (bot/constants.py and bot/seed.py) and the
// limits the old panel enforced (bot/web/app.py at tag pre-split).

export const MAX_PROOF_IMAGES = 5;
export const MAX_TICKET_AUTO_CLOSE_DAYS = 90;
export const DEFAULT_TICKET_AUTO_CLOSE_DAYS = 3;
export const TICKET_MESSAGE_LIMIT = 4000;
export const TELEGRAM_MESSAGE_LIMIT = 4096;
export const BUTTON_LABEL_BYTES = 64;
export const CATEGORY_NAME_LIMIT = 40;
export const STAFF_LABEL_LIMIT = 80;

/** Group ids used by the old sample content. Approvals fail until a real group is set. */
export const PLACEHOLDER_GROUP_IDS: ReadonlySet<number> = new Set([-1000000000000, -1000000000001]);

/** bot_status values that mean the bot is still in the group. */
export const BOT_IN_GROUP: ReadonlySet<string> = new Set(["administrator", "member", "restricted"]);

export const LIVE_PURCHASE_STATUSES = ["plan_selected", "payment_pending", "approving", "approved"] as const;

export const MESSAGE_KEYS = ["welcome", "short_info", "approved", "rejected"] as const;
export type MessageKey = (typeof MESSAGE_KEYS)[number];

export const MESSAGE_FIELDS: ReadonlyArray<{ key: MessageKey; label: string; help: string }> = [
  { key: "welcome", label: "Welcome message", help: "Shown at the top of /start." },
  { key: "short_info", label: "Short info", help: "Shown under the welcome message." },
  {
    key: "approved",
    label: "Success message",
    help: "Sent after approval. Use {plan} for the plan name and {link} for the invite. If {link} is left out, the invite link is still added.",
  },
  { key: "rejected", label: "Rejection message", help: "Sent after rejection. Use {plan} for the plan name." },
];

export const ONBOARDING_STEPS = ["messages", "upi", "plan", "proofs", "review"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];
export const ONBOARDING_LABELS: Record<OnboardingStep, string> = {
  messages: "Messages",
  upi: "UPI",
  plan: "Plan",
  proofs: "Proofs",
  review: "Review",
};

export const LIMITS = {
  message: 3500,
  planName: 80,
  description: 2000,
  upiId: 100,
  groupTitle: 128,
  passwordMin: 8,
  passwordMax: 200,
  price: { min: 0, max: 100_000_000 },
  groupId: { min: -1_000_000_000_000_000, max: 1_000_000_000_000_000 },
  sortOrder: { min: -100_000, max: 100_000 },
  paymentLimit: { min: 1, max: 1_000_000 },
} as const;

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,32}$/;

// File dialogs label 1024-based sizes as "MB". 5_000_000 bytes is about 4.77 MB there,
// so a file the dialog calls 4.8 MB was rejected as larger than 5 MB.
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_TOO_LARGE = "That image is larger than 5 MB.";
export const IMAGE_ACCEPT = "image/png,image/jpeg,image/gif,image/webp";
