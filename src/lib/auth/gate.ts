import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { finishResetMedia } from "@/lib/reset-media";
import { countStaff, getStaff } from "@/lib/data/staff";
import { shopIsOpen } from "@/lib/data/settings";
import type { StaffAccount } from "@/lib/data/types";
import { readSession } from "./session";

/**
 * Which part of the panel a request is for:
 * - setup: the first-account page, only while there are no staff accounts
 * - login: the sign-in page
 * - onboarding: the setup wizard, only while the shop is not open
 * - console: every other page, only after the shop is open
 * - media: QR and proof images, for any signed-in staff member
 */
export type Area = "setup" | "login" | "onboarding" | "console" | "media";

/** Where a signed-in staff member belongs. */
export async function homePath(): Promise<string> {
  return (await shopIsOpen()) ? "/" : "/onboarding";
}

async function currentStaff(): Promise<StaffAccount | null> {
  const staffId = await readSession();
  return staffId === null ? null : getStaff(staffId);
}

/**
 * Port of the old panel's _guard. Redirects when the request does not belong
 * in `area`; otherwise returns the signed-in staff member. Every page, Server
 * Action and media route calls it, because layouts do not re-run on navigation.
 */
export async function gate(area: "setup" | "login"): Promise<null>;
export async function gate(area: "onboarding" | "console" | "media"): Promise<StaffAccount>;
export async function gate(area: Area): Promise<StaffAccount | null> {
  // Every answer depends on the database and the session, so nothing gated may be
  // prerendered at build time (a redirect would be frozen into the build).
  await connection();
  if ((await countStaff()) === 0) {
    if (area === "setup") {
      await finishResetMedia();
      return null;
    }
    redirect("/setup");
  }
  if (area === "setup") redirect("/login");

  const staff = await currentStaff();
  if (area === "login") {
    if (staff) redirect(await homePath());
    return null;
  }
  if (!staff) redirect("/login");

  const open = await shopIsOpen();
  if (open && area === "onboarding") redirect("/");
  if (!open && area === "console") redirect("/onboarding");
  return staff;
}
