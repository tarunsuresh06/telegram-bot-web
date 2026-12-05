import "server-only";
import { cookies } from "next/headers";

// The old panel's flash messages. A Server Action records one and redirects;
// the next page shows it once (FlashList clears the cookie in the browser).

export type FlashKind = "ok" | "error";
export type Flash = { kind: FlashKind; text: string };

const COOKIE = "flash";

function parse(raw: string | undefined): Flash[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(decodeURIComponent(raw)) as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is Flash =>
        typeof item?.text === "string" && (item?.kind === "ok" || item?.kind === "error"),
    );
  } catch {
    return [];
  }
}

/** Adds a message for the next page. Only call from a Server Action. */
export async function setFlash(kind: FlashKind, text: string): Promise<void> {
  const store = await cookies();
  const items = [...parse(store.get(COOKIE)?.value), { kind, text }];
  store.set(COOKIE, encodeURIComponent(JSON.stringify(items)), {
    path: "/",
    maxAge: 60,
    sameSite: "lax",
    httpOnly: false,
  });
}

/** The waiting messages and a key that changes whenever they do. */
export async function readFlash(): Promise<{ items: Flash[]; key: string }> {
  const raw = (await cookies()).get(COOKIE)?.value;
  return { items: parse(raw), key: raw ?? "" };
}
