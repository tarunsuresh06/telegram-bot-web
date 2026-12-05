import { parsePyIso } from "./py";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (value: number) => String(value).padStart(2, "0");

/** _stamp(): "05 Dec 2026, 14:03 UTC", "—" when empty, the raw text when it does not parse. */
export function stamp(value: string | null | undefined): string {
  if (!value) return "—";
  const date = parsePyIso(value);
  if (!date) return value;
  return (
    `${pad(date.getUTCDate())} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}, ` +
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`
  );
}

type NamedUser = {
  telegramId: number;
  username: string | null;
  firstName: string | null;
  lastName: string | null;
};

/** display_user() from bot/messages.py */
export function displayUser(user: NamedUser): string {
  const name = [user.firstName, user.lastName].filter((part) => part).join(" ");
  if (user.username) return name ? `${name} (@${user.username})` : `@${user.username}`;
  return name || `User ${user.telegramId}`;
}

export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}
