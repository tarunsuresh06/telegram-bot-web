import { describe, expect, it } from "vitest";

import { listMessages, saveMessages } from "@/lib/data/messages";
import { createPlan, deletePlan, listAllPlans, updatePlan, type PlanInput } from "@/lib/data/plans";
import { getGroupByChatId, listGroups, listJoinedGroups, renameGroup } from "@/lib/data/groups";
import { addProof, listProofImages, moveProof, removeProof } from "@/lib/data/proofs";
import { completeOnboarding, getSettings, onboardingState, setOnboardingStep, ticketAutoCloseDays } from "@/lib/data/settings";
import { createUpiAccount, deleteUpiAccount, listUpiUsage, updateUpiAccount } from "@/lib/data/upi";
import { NotFoundError, UserError } from "@/lib/data/errors";
import { pyIso } from "@/lib/py";
import { setupTestDatabase } from "./harness";

const db = setupTestDatabase();

const plan = (overrides: Partial<PlanInput> = {}): PlanInput => ({
  name: "Starter",
  description: "Access",
  priceInr: 499,
  groupChatId: -1001,
  groupTitle: "Starter group",
  sortOrder: 1,
  isActive: true,
  ...overrides,
});

async function addPurchase(planId: number, upiAccountId: number | null = null, countedAt: string | null = null) {
  const now = pyIso(new Date());
  await db.query(
    `insert into users (telegram_id, username, first_name, last_name, created_at, updated_at)
     values (10, 'ada', 'Ada', null, $1, $1) on conflict do nothing`,
    [now],
  );
  await db.query(
    `insert into purchases (user_id, plan_id, status, upi_account_id, upi_counted_at, created_at, updated_at)
     values (10, $1, 'payment_pending', $2, $3, $4, $4)`,
    [planId, upiAccountId, countedAt, now],
  );
}

describe("settings and onboarding", () => {
  it("starts closed on the messages step with a three-day auto-close", async () => {
    expect(await onboardingState()).toEqual({ complete: false, step: "messages" });
    expect(await ticketAutoCloseDays()).toBe(3);
    await setOnboardingStep("plan");
    expect(await onboardingState()).toEqual({ complete: false, step: "plan" });
    await completeOnboarding();
    expect(await onboardingState()).toEqual({ complete: true, step: "done" });
  });

  it("mirrors welcome and short info into settings and keeps bodies unstripped", async () => {
    await saveMessages({ welcome: " Hi \n", short_info: "Pick a plan" });
    expect(await listMessages()).toEqual({ welcome: " Hi \n", short_info: "Pick a plan", approved: "", rejected: "" });
    const settings = await getSettings();
    expect(settings.welcomeMessage).toBe(" Hi \n");
    expect(settings.shortInfo).toBe("Pick a plan");
    await expect(saveMessages({ nope: "x" } as never)).rejects.toThrow("Unknown message: nope");
  });
});

describe("UPI accounts", () => {
  it("numbers accounts, mirrors the first active one, and counts 24-hour use", async () => {
    const first = await createUpiAccount(" one@upi ", "", 2);
    const second = await createUpiAccount("two@upi", "data/qr/upi-2.png", null);
    expect([first.sortOrder, second.sortOrder]).toEqual([1, 2]);
    expect(first.qrPath).toBeNull();
    expect((await getSettings()).upiId).toBe("one@upi");

    await updateUpiAccount(first.id, "one@upi", null, 2, { isActive: false });
    expect(await getSettings()).toMatchObject({ upiId: "two@upi", upiQrPath: "data/qr/upi-2.png" });

    const created = await createPlan(plan());
    await addPurchase(created.id, second.id, pyIso(new Date()));
    await addPurchase(created.id, second.id, pyIso(new Date(Date.now() - 25 * 3600 * 1000)));
    const usage = await listUpiUsage();
    expect(usage.map((item) => [item.account.upiId, item.usedIn24h])).toEqual([
      ["one@upi", 0],
      ["two@upi", 1],
    ]);
  });

  it("validates and refuses to delete an account with a payment", async () => {
    await expect(createUpiAccount("  ", null, null)).rejects.toThrow("Enter the UPI ID.");
    await expect(createUpiAccount("x@upi", null, 0)).rejects.toThrow("Payments per 24 hours must be at least 1.");
    await expect(updateUpiAccount(999, "x@upi", null, null, { isActive: true })).rejects.toBeInstanceOf(NotFoundError);

    const account = await createUpiAccount("pay@upi", null, null);
    const created = await createPlan(plan());
    await addPurchase(created.id, account.id);
    await expect(deleteUpiAccount(account.id)).rejects.toThrow(
      "pay@upi has a payment, so it cannot be deleted. Turn off Active to hide it.",
    );

    const spare = await createUpiAccount("spare@upi", null, null);
    expect((await deleteUpiAccount(spare.id)).upiId).toBe("spare@upi");
  });

  it("clears the mirror when no account is active", async () => {
    const only = await createUpiAccount("only@upi", "data/qr/upi-1.png", null);
    await deleteUpiAccount(only.id);
    expect(await getSettings()).toMatchObject({ upiId: "", upiQrPath: null });
  });
});

describe("proof images", () => {
  it("stops at five, moves one place at a time, and renumbers from 0", async () => {
    const ids: number[] = [];
    for (let index = 0; index < 5; index++) ids.push((await addProof(`data/proofs/${index}.png`)).id);
    await expect(addProof("data/proofs/extra.png")).rejects.toThrow("At most 5 proof images are allowed.");

    await moveProof(ids[0], 1);
    await moveProof(ids[4], 1);
    expect((await listProofImages()).map((proof) => proof.id)).toEqual([ids[1], ids[0], ids[2], ids[3], ids[4]]);

    expect(await removeProof(ids[1])).toBe("data/proofs/1.png");
    expect(await removeProof(ids[1])).toBeNull();
    expect((await listProofImages()).map((proof) => proof.sortOrder)).toEqual([0, 1, 2, 3]);
    await expect(moveProof(9999, -1)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("plans and groups", () => {
  it("stores the group title, refuses duplicate names, and rolls back the group", async () => {
    const created = await createPlan(plan());
    expect(created).toMatchObject({ name: "Starter", groupChatId: -1001, isActive: true });
    expect((await getGroupByChatId(-1001))?.title).toBe("Starter group");

    await expect(createPlan(plan({ groupChatId: -2002, groupTitle: "Other" }))).rejects.toThrow(
      "A plan named Starter already exists.",
    );
    expect(await getGroupByChatId(-2002)).toBeNull();

    const other = await createPlan(plan({ name: "VIP", groupChatId: -1001, groupTitle: "" }));
    expect((await getGroupByChatId(-1001))?.title).toBe("");
    await expect(updatePlan(other.id, plan({ name: "Starter" }))).rejects.toBeInstanceOf(UserError);
    expect((await updatePlan(other.id, plan({ name: "VIP", priceInr: 999 }))).priceInr).toBe(999);
    expect((await listAllPlans()).map((item) => item.name)).toEqual(["Starter", "VIP"]);
  });

  it("deletes an unpaid plan and its group only when nothing else needs the group", async () => {
    const shared = await createPlan(plan());
    const sibling = await createPlan(plan({ name: "VIP" }));
    expect(await deletePlan(shared.id)).toBe("Starter");
    expect(await getGroupByChatId(-1001)).not.toBeNull();

    await db.query("update groups set bot_status = 'administrator' where chat_id = -1001");
    await deletePlan(sibling.id);
    expect(await getGroupByChatId(-1001)).not.toBeNull();
    expect((await listJoinedGroups()).map((group) => group.chatId)).toEqual([-1001]);

    const lonely = await createPlan(plan({ name: "Solo", groupChatId: -3003 }));
    await deletePlan(lonely.id);
    expect(await getGroupByChatId(-3003)).toBeNull();

    const paid = await createPlan(plan({ name: "Paid", groupChatId: -4004 }));
    await addPurchase(paid.id);
    await expect(deletePlan(paid.id)).rejects.toThrow("Paid has a payment, so it cannot be deleted. Turn off Active to hide it.");
  });

  it("renames a group by id", async () => {
    await createPlan(plan());
    const [group] = await listGroups();
    await renameGroup(group.id, "Renamed");
    expect((await getGroupByChatId(-1001))?.title).toBe("Renamed");
    await expect(renameGroup(999, "x")).rejects.toBeInstanceOf(NotFoundError);
  });
});
