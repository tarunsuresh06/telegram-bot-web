// Form parsing and validation, ported from the helpers in bot/web/app.py
// (tag pre-split). The error strings are user-facing and match the old panel.
import { LIMITS, MESSAGE_FIELDS, USERNAME_PATTERN, type MessageKey } from "./constants";
import { cpLen, pyStrip } from "./py";

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T>(error: string): Result<T> => ({ ok: false, error });

type Field = FormDataEntryValue | null | undefined;

/** form.get(key, "") */
export function field(form: FormData, key: string): Field {
  return form.has(key) ? form.get(key) : "";
}

/** form.get(key, "") when the caller needs a string, as the templates always post text. */
export function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

/** _limited_text: CRLF becomes LF, the length is checked, the text is not stripped. */
export function limitedText(value: Field, limit: number, label: string): Result<string> {
  if (typeof value !== "string") return fail(`${label} must be text.`);
  const normalized = value.replaceAll("\r\n", "\n");
  if (cpLen(normalized) > limit) return fail(`${label} must be ${limit} characters or fewer.`);
  return ok(normalized);
}

type NumberRange = { min: number; max: number; allowZero?: boolean };

/** _whole_number */
export function wholeNumber(value: Field, label: string, range: NumberRange): Result<number> {
  const stripped = typeof value === "string" ? pyStrip(value) : null;
  if (stripped === null || !/^-?[0-9]+$/.test(stripped)) return fail(`${label} must be a whole number.`);
  const number = Number(stripped);
  if (number === 0 && range.allowZero === false) return fail(`${label} cannot be 0.`);
  if (number < range.min || number > range.max) return fail(`${label} is out of range.`);
  return ok(number);
}

/** _optional_payment_limit: blank means no limit. */
export function optionalPaymentLimit(value: Field): Result<number | null> {
  if (typeof value !== "string" || !pyStrip(value)) return ok(null);
  return wholeNumber(value, "Payments per 24 hours", { ...LIMITS.paymentLimit, allowZero: false });
}

export type UpiValues = { upiId: string; dailyPaymentLimit: number | null; isActive: boolean };

/** The Active box only counts when the form says it rendered one. */
function postedActive(form: FormData): boolean {
  return form.has("active_field") ? form.getAll("is_active").includes("1") : true;
}

/** _parse_upi_form */
export function parseUpiForm(form: FormData): Result<UpiValues> {
  const upiId = limitedText(field(form, "upi_id"), LIMITS.upiId, "UPI ID");
  if (!upiId.ok) return upiId;
  if (!pyStrip(upiId.value)) return fail("Enter the UPI ID.");
  const limit = optionalPaymentLimit(field(form, "daily_payment_limit"));
  if (!limit.ok) return limit;
  return ok({ upiId: pyStrip(upiId.value), dailyPaymentLimit: limit.value, isActive: postedActive(form) });
}

export type PostedUpi = { upiId: string; dailyPaymentLimit: string; isActive: boolean };

/** _posted_upi: the raw values, to refill the form after an error. */
export function postedUpi(form: FormData): PostedUpi {
  return {
    upiId: text(form, "upi_id"),
    dailyPaymentLimit: text(form, "daily_payment_limit"),
    isActive: postedActive(form),
  };
}

export type PlanValues = {
  name: string;
  description: string;
  priceInr: number;
  groupChatId: number;
  groupTitle: string;
  sortOrder: number;
  isActive: boolean;
};

/** known_group wins when it is set; otherwise the typed chat id. */
function chosenGroup(form: FormData): string {
  return pyStrip(text(form, "known_group")) || text(form, "group_chat_id");
}

/**
 * _plan_form. `titleFor` looks up the title already stored for a group, which is
 * kept when the posted title is blank.
 */
export async function planForm(
  form: FormData,
  titleFor: (chatId: number) => Promise<string | null>,
): Promise<Result<PlanValues>> {
  const rawName = limitedText(field(form, "name"), LIMITS.planName, "Name");
  if (!rawName.ok) return rawName;
  const name = pyStrip(rawName.value);
  if (!name) return fail("Enter a plan name.");
  const description = limitedText(field(form, "description"), LIMITS.description, "Description");
  if (!description.ok) return description;
  const price = wholeNumber(field(form, "price_inr"), "Price", LIMITS.price);
  if (!price.ok) return price;
  const chosen = chosenGroup(form);
  if (!pyStrip(chosen)) return fail("Choose a group the bot is in, or enter its chat id.");
  const groupChatId = wholeNumber(chosen, "Group ID", { ...LIMITS.groupId, allowZero: false });
  if (!groupChatId.ok) return groupChatId;
  const rawTitle = limitedText(field(form, "group_title"), LIMITS.groupTitle, "Group title");
  if (!rawTitle.ok) return rawTitle;
  let title = rawTitle.value;
  if (!pyStrip(title)) {
    const existing = await titleFor(groupChatId.value);
    if (existing && pyStrip(existing)) title = existing;
  }
  const sortOrder = wholeNumber(field(form, "sort_order"), "Sort order", LIMITS.sortOrder);
  if (!sortOrder.ok) return sortOrder;
  return ok({
    name,
    description: pyStrip(description.value),
    priceInr: price.value,
    groupChatId: groupChatId.value,
    groupTitle: pyStrip(title),
    sortOrder: sortOrder.value,
    isActive: form.get("is_active") === "1",
  });
}

export type PostedPlan = {
  name: string;
  description: string;
  priceInr: string;
  groupChatId: string;
  groupTitle: string;
  sortOrder: string;
  isActive: boolean;
};

/** _posted_plan */
export function postedPlan(form: FormData): PostedPlan {
  return {
    name: text(form, "name"),
    description: text(form, "description"),
    priceInr: text(form, "price_inr"),
    groupChatId: chosenGroup(form),
    groupTitle: text(form, "group_title"),
    sortOrder: text(form, "sort_order"),
    isActive: form.get("is_active") === "1",
  };
}

/** _password_pair */
export function passwordPair(form: FormData): Result<string> {
  const password = field(form, "password");
  const confirm = field(form, "confirm");
  if (typeof password !== "string" || typeof confirm !== "string") return fail("Enter a password.");
  const length = cpLen(password);
  if (length < LIMITS.passwordMin || length > LIMITS.passwordMax) {
    return fail(`Password must be ${LIMITS.passwordMin} to ${LIMITS.passwordMax} characters.`);
  }
  if (password !== confirm) return fail("The passwords do not match.");
  return ok(password);
}

/** _new_account */
export function newAccount(form: FormData): Result<{ username: string; password: string }> {
  const username = pyStrip(text(form, "username"));
  if (!USERNAME_PATTERN.test(username)) return fail("Username must be 3 to 32 letters, numbers, or underscores.");
  const password = passwordPair(form);
  if (!password.ok) return password;
  return ok({ username, password: password.value });
}

export type MessageBodies = Record<MessageKey, string>;

/** _message_bodies: every message is checked against the 3500-character limit. */
export function messageBodies(form: FormData): Result<MessageBodies> {
  const bodies = {} as MessageBodies;
  for (const { key, label } of MESSAGE_FIELDS) {
    const body = limitedText(field(form, key), LIMITS.message, label);
    if (!body.ok) return body;
    bodies[key] = body.value;
  }
  return ok(bodies);
}

/** The raw message values, to refill the form after an error. */
export function postedMessages(form: FormData): MessageBodies {
  const bodies = {} as MessageBodies;
  for (const { key } of MESSAGE_FIELDS) bodies[key] = text(form, key);
  return bodies;
}
