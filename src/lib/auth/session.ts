import "server-only";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";

import { env } from "@/lib/env";

const COOKIE = "session";
const LIFETIME_SECONDS = 7 * 24 * 60 * 60;

/** Signs in a staff member. Only call from a Server Action or Route Handler. */
export async function startSession(staffId: number): Promise<void> {
  const { sessionSecret, secureCookies } = env();
  const token = await new SignJWT({ sid: staffId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${LIFETIME_SECONDS}s`)
    .sign(sessionSecret);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies,
    path: "/",
    maxAge: LIFETIME_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** The signed-in staff id, or null. The caller still checks the account exists. */
export async function readSession(): Promise<number | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, env().sessionSecret, { algorithms: ["HS256"] });
    return typeof payload.sid === "number" && Number.isInteger(payload.sid) ? payload.sid : null;
  } catch {
    return null;
  }
}
