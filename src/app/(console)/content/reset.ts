"use server";

import { sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { gate } from "@/lib/auth/gate";
import { endSession } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/passwords";
import { db } from "@/lib/db/client";
import { isMainAdmin } from "@/lib/archive";
import { stageResetMedia, finishResetMedia } from "@/lib/reset-media";
import { setFlash } from "@/lib/flash";
import { findStaffLogin } from "@/lib/data/staff";

export async function resetAll(form: FormData) {
  const staff = await gate("console");
  if (!isMainAdmin(staff.id)) throw new Error("Main Admin required.");
  const login = await findStaffLogin(staff.username);
  if (
    form.get("confirmation") !== "RESET ALL DATA" ||
    login?.staff.id !== staff.id ||
    !(await verifyPassword(String(form.get("password") ?? ""), login.passwordHash))
  ) {
    await setFlash("error", "Check your password and type RESET ALL DATA.");
    redirect("/content");
  }
  await db().transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(620031)`);
    await tx.execute(sql`LOCK TABLE archive_posts,archive_sources,archive_restores,archive_deliveries,
      media_cleanup,admin_messages,ticket_drafts,ticket_notifications,ticket_messages,tickets,
      support_categories,purchases,users,plans,groups,upi_accounts,proof_images,messages,settings,staff IN ACCESS EXCLUSIVE MODE`);
    if (
      !(
        await tx.execute(
          sql`SELECT 1 FROM staff WHERE id=${staff.id} AND password_hash=${login.passwordHash}`,
        )
      ).rowCount
    )
      throw new Error("Account changed during reset.");
    await stageResetMedia(tx);
    // Keep identity counters increasing so previously signed sessions cannot match new accounts.
    await tx.execute(sql`TRUNCATE archive_posts,archive_sources,archive_restores,archive_deliveries,media_cleanup,
      admin_messages,ticket_drafts,ticket_notifications,ticket_messages,tickets,support_categories,purchases,
      users,plans,groups,upi_accounts,proof_images,messages,settings,staff CONTINUE IDENTITY`);
    await tx.execute(sql`INSERT INTO settings(id,archive_since) VALUES(1,now())`);
    await tx.execute(sql`INSERT INTO support_categories(name,sort_order,created_at)
      VALUES ('Payment Issue',1,now()),('Group Access',2,now()),('General',3,now())`);
  });
  await endSession();
  await finishResetMedia();
  redirect("/setup");
}
