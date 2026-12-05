import { describe, expect, it } from "vitest";

import { ticketAutoClosedText, ticketClosedText } from "@/lib/bot-texts";
import { NotFoundError } from "@/lib/data/errors";
import { setTicketAutoCloseDays } from "@/lib/data/settings";
import { countStaff, createStaff, deleteStaff, findStaffLogin, setStaffPassword } from "@/lib/data/staff";
import {
  createSupportCategory,
  deleteSupportCategory,
  listSupportCategories,
  updateSupportCategory,
} from "@/lib/data/support";
import {
  addStaffMessage,
  claimPendingNotice,
  claimStaffDelivery,
  closeInactiveTickets,
  closeTicket,
  countOpenTickets,
  getTicket,
  listTicketMessages,
  listTickets,
  releaseStaffDelivery,
  restorePendingNotice,
} from "@/lib/data/tickets";
import { pyIso } from "@/lib/py";
import { setupTestDatabase } from "./harness";

const db = setupTestDatabase();

async function openTicket(userId = 10, categoryId = 1, lastUserAt = pyIso(new Date())): Promise<number> {
  const now = pyIso(new Date());
  await db.query(
    `insert into users (telegram_id, username, first_name, last_name, created_at, updated_at)
     values ($1, 'ada', 'Ada', 'Lovelace', $2, $2) on conflict do nothing`,
    [userId, now],
  );
  const { rows } = await db.query(
    `insert into tickets (user_id, category_id, category_name, status, created_at, last_user_message_at, updated_at)
     values ($1, $2, (select name from support_categories where id = $2), 'open', $3, $4, $3) returning id`,
    [userId, categoryId, now, lastUserAt],
  );
  await db.query(`insert into ticket_drafts (user_id, category_id, created_at) values ($1, $2, $3) on conflict do nothing`, [
    userId,
    categoryId,
    now,
  ]);
  return rows[0].id as number;
}

describe("staff accounts", () => {
  it("creates the first account once, matches usernames case-insensitively, and keeps the last account", async () => {
    const owner = await createStaff(" Owner ", "hash-1", { firstOnly: true });
    expect(owner.username).toBe("Owner");
    await expect(createStaff("other", "hash", { firstOnly: true })).rejects.toThrow("A staff account already exists.");
    await expect(createStaff("OWNER", "hash")).rejects.toThrow("The username OWNER is already in use.");

    expect((await findStaffLogin(" owner "))?.passwordHash).toBe("hash-1");
    await setStaffPassword(owner.id, "hash-2");
    expect((await findStaffLogin("Owner"))?.passwordHash).toBe("hash-2");
    await expect(setStaffPassword(999, "x")).rejects.toBeInstanceOf(NotFoundError);

    await expect(deleteStaff(owner.id)).rejects.toThrow("The last staff account cannot be removed.");
    const editor = await createStaff("editor", "hash");
    await expect(deleteStaff(999)).rejects.toBeInstanceOf(NotFoundError);
    await deleteStaff(editor.id);
    expect(await countStaff()).toBe(1);
  });
});

describe("support categories", () => {
  it("starts with the seeded defaults and enforces names", async () => {
    expect((await listSupportCategories()).map((category) => category.name)).toEqual([
      "Payment Issue",
      "Group Access",
      "General",
    ]);
    const added = await createSupportCategory(" Refunds ");
    expect(added).toMatchObject({ name: "Refunds", sortOrder: 4, isActive: true, ticketCount: 0 });
    await expect(createSupportCategory("refunds")).rejects.toThrow("That category already exists.");
    await expect(createSupportCategory(" ")).rejects.toThrow("Enter a category name.");
    await expect(createSupportCategory("x".repeat(41))).rejects.toThrow(
      "Use a category name of 40 characters or fewer that fits on a button.",
    );
    // 22 four-byte characters fit in 40 characters but not in 64 bytes.
    await expect(createSupportCategory("😀".repeat(22))).rejects.toThrow("fits on a button");

    const renamed = await updateSupportCategory(added.id, "Refund", { isActive: false });
    expect(renamed).toMatchObject({ name: "Refund", isActive: false });
    await expect(updateSupportCategory(999, "Gone", { isActive: true })).rejects.toThrow("That category was not found.");
    await expect(updateSupportCategory(added.id, "general", { isActive: true })).rejects.toThrow("That category already exists.");
    expect((await listSupportCategories({ activeOnly: true })).map((category) => category.name)).not.toContain("Refund");
  });

  it("deletes unused categories and their drafts, but not used ones", async () => {
    await openTicket(10, 1);
    await expect(deleteSupportCategory(1)).rejects.toThrow("This category is used by tickets. Turn it off instead.");
    await db.query("insert into users (telegram_id, created_at, updated_at) values (11, 'x', 'x')");
    await db.query("insert into ticket_drafts (user_id, category_id, created_at) values (11, 2, 'x')");
    await deleteSupportCategory(2);
    expect((await db.query("select count(*)::int as n from ticket_drafts where category_id = 2")).rows[0].n).toBe(0);
    await expect(deleteSupportCategory(2)).rejects.toThrow("That category was not found.");
  });
});

describe("tickets", () => {
  it("lists open tickets with their user and stores staff replies for delivery", async () => {
    const ticketId = await openTicket();
    expect(await countOpenTickets()).toBe(1);
    const [row] = await listTickets("open");
    expect(row.ticket.id).toBe(ticketId);
    expect(row.user).toMatchObject({ telegramId: 10, firstName: "Ada" });
    expect(await listTickets("closed")).toEqual([]);
    expect(await listTickets("bogus")).toHaveLength(1);

    await expect(addStaffMessage(ticketId, "  ", "owner")).rejects.toThrow("Send a message.");
    await expect(addStaffMessage(ticketId, "x".repeat(4001), "owner")).rejects.toThrow("Send 4000 characters or fewer.");
    const before = (await getTicket(ticketId))!.lastUserMessageAt;
    const saved = await addStaffMessage(ticketId, " Send the screenshot again. ", "   ");
    expect(saved).toMatchObject({ sender: "staff", message: "Send the screenshot again.", staffLabel: "Staff", deliveredAt: null });
    expect((await getTicket(ticketId))!.lastUserMessageAt).toBe(before);

    const claimed = await claimStaffDelivery(saved!.id);
    expect(claimed?.userId).toBe(10);
    expect(await claimStaffDelivery(saved!.id)).toBeNull();
    await releaseStaffDelivery(saved!.id);
    expect((await listTicketMessages(ticketId))[0].deliveredAt).toBeNull();
  });

  it("closes once, clears the user's draft, and hands the notice out once", async () => {
    const ticketId = await openTicket();
    await expect(closeTicket(ticketId, " ")).rejects.toThrow("Enter a close notice.");
    const closed = await closeTicket(ticketId, ticketClosedText(ticketId));
    expect(closed).toMatchObject({ status: "closed", pendingNotice: ticketClosedText(ticketId) });
    expect(await closeTicket(ticketId, "again")).toBeNull();
    expect(await addStaffMessage(ticketId, "late", "owner")).toBeNull();
    expect((await db.query("select count(*)::int as n from ticket_drafts")).rows[0].n).toBe(0);

    const notice = await claimPendingNotice(ticketId);
    expect(notice).toEqual({ userId: 10, text: ticketClosedText(ticketId) });
    expect(await claimPendingNotice(ticketId)).toBeNull();
    await restorePendingNotice(ticketId, notice!.text);
    expect((await getTicket(ticketId))!.pendingNotice).toBe(notice!.text);
    await restorePendingNotice(ticketId, "older");
    expect((await getTicket(ticketId))!.pendingNotice).toBe(notice!.text);
  });

  it("auto-closes tickets with no user message inside the window", async () => {
    const day = 24 * 3600 * 1000;
    const stale = await openTicket(10, 1, pyIso(new Date(Date.now() - 4 * day)));
    const fresh = await openTicket(11, 1, pyIso(new Date(Date.now() - 1 * day)));

    const closed = await closeInactiveTickets(ticketAutoClosedText);
    expect(closed.map((ticket) => ticket.id)).toEqual([stale]);
    expect(closed[0].pendingNotice).toBe(ticketAutoClosedText(stale, 3));
    expect((await getTicket(fresh))!.status).toBe("open");

    await setTicketAutoCloseDays(0);
    const ancient = await openTicket(12, 1, pyIso(new Date(Date.now() - 400 * day)));
    expect(await closeInactiveTickets(ticketAutoClosedText)).toEqual([]);
    expect((await getTicket(ancient))!.status).toBe("open");
    await expect(setTicketAutoCloseDays(91)).rejects.toThrow("Auto-close must be from 0 to 90 days. Use 0 to turn it off.");
  });
});
