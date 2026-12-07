// One run through the whole panel against the production build, in the order a
// new shop is set up: first account, onboarding, then every console page.
import { expect, test, type Page } from "@playwright/test";
import pg from "pg";

import { E2E_DATABASE_URL } from "../../playwright.config";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const image = (name: string) => ({ name, mimeType: "image/png", buffer: PNG });

const GROUP_ID = "-1001234567890";

async function sql<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, values: unknown[] = []) {
  const client = new pg.Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();
  try {
    return (await client.query<T>(text, values)).rows;
  } finally {
    await client.end();
  }
}

async function expectFlash(page: Page, text: string) {
  await expect(page.getByRole("status").filter({ hasText: text }).first()).toBeVisible();
}

async function imageLoaded(page: Page, name: string) {
  const img = page.getByRole("img", { name, exact: true }).first();
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
}

test("set up the shop and use every page", async ({ page, browser }) => {
  // The bot records a group it was added to; the plan step should offer it.
  const now = new Date().toISOString();
  await sql(
    `insert into groups (chat_id, title, bot_status, created_at, updated_at) values ($1, 'VIP Group', 'administrator', $2, $2)`,
    [Number(GROUP_ID), now],
  );

  await test.step("first staff account", async () => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/setup$/);
    await page.getByLabel("Username").fill("owner");
    await page.getByLabel("Password", { exact: true }).fill("owner-pass-1");
    await page.getByLabel("Confirm password").fill("something-else");
    await page.getByRole("button", { name: "Create account" }).click();
    await expectFlash(page, "The passwords do not match.");
    await expect(page.getByLabel("Username")).toHaveValue("owner");

    await page.getByLabel("Password", { exact: true }).fill("owner-pass-1");
    await page.getByRole("button", { name: "Show" }).first().click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
    await page.getByLabel("Confirm password").fill("owner-pass-1");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding$/);
    await expectFlash(page, "Staff account created.");
  });

  await test.step("onboarding stays in front until the shop is open", async () => {
    await page.goto("/plans");
    await expect(page).toHaveURL(/\/onboarding$/);
  });

  await test.step("onboarding: messages", async () => {
    await expect(page.getByText("Step 1 of 5")).toBeVisible();
    await page.getByLabel("Welcome message").fill("Welcome to the pass store.");
    await page.getByLabel("Short info").fill("Pick a plan, pay by UPI, send the screenshot.");
    const approved = page.getByLabel("Success message");
    await approved.fill("Paid for ");
    await page.getByRole("button", { name: "+ {plan}" }).first().click();
    await expect(approved).toHaveValue("Paid for {plan}");
    await expect(page.getByText(/^15 \/ 3500$/)).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Step 2 of 5")).toBeVisible();
  });

  await test.step("onboarding: UPI with a QR", async () => {
    await page.getByLabel("UPI ID").fill("shop@upi");
    await page.getByLabel("Payments per 24 hours").fill("abc");
    await page.getByRole("button", { name: "Continue" }).click();
    await expectFlash(page, "Payments per 24 hours must be a whole number.");
    await expect(page.getByLabel("UPI ID")).toHaveValue("shop@upi");

    await page.getByLabel("Payments per 24 hours").fill("5");
    await page.locator('input[name="qr"]').setInputFiles(image("qr.png"));
    await expect(page.getByText("qr.png")).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Step 3 of 5")).toBeVisible();

    // Back keeps what was saved, including the QR.
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByText("Step 2 of 5")).toBeVisible();
    await expect(page.getByLabel("UPI ID")).toHaveValue("shop@upi");
    await imageLoaded(page, "UPI QR");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Step 3 of 5")).toBeVisible();
  });

  await test.step("onboarding: plan from the group list", async () => {
    await page.getByLabel("Plan name").fill("VIP");
    await page.getByLabel("Price in rupees").fill("499");
    await page.getByLabel("Description").fill("Lifetime access");
    await page.getByLabel("Group", { exact: true }).selectOption(GROUP_ID);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Step 4 of 5")).toBeVisible();
    const [plan] = await sql<{ group_chat_id: string; is_active: number }>("select group_chat_id, is_active from plans");
    expect(plan).toEqual({ group_chat_id: GROUP_ID, is_active: 1 });
  });

  await test.step("onboarding: proof and review", async () => {
    await page.locator('input[name="proof"]').setInputFiles(image("proof.png"));
    await page.getByRole("button", { name: "Add image" }).click();
    await expectFlash(page, "Proof image added.");
    await imageLoaded(page, "Proof 1");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByText("Step 5 of 5")).toBeVisible();
    await expect(page.getByText("shop@upi")).toBeVisible();
    await expect(page.getByText("5 payments per 24 hours")).toBeVisible();
    await expect(page.getByText(`Group ${GROUP_ID}`)).toBeVisible();
    await expect(page.getByText("1 image", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Open the shop" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expectFlash(page, "The shop is open. Buyers see this on their next message.");
  });

  await test.step("overview", async () => {
    await expect(page.getByRole("heading", { name: "Current content" })).toBeVisible();
    await expect(page.getByText("Welcome to the pass store.")).toBeVisible();
    await expect(page.getByRole("link", { name: "VIP", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "VIP Group" })).toBeVisible();
    await expect(page.getByText("Bot is in")).toBeVisible();
    await imageLoaded(page, "Proof 1");

    await page.getByLabel("Group title").fill("VIP Lounge");
    await page.getByRole("button", { name: "Save title" }).click();
    await expectFlash(page, "Group title saved.");
    await expect(page.getByRole("heading", { name: "VIP Lounge" })).toBeVisible();
  });

  await test.step("plans: add, fix an error, edit, delete", async () => {
    await page.getByRole("link", { name: "Plans", exact: true }).click();
    await page.getByRole("link", { name: "Add plan" }).click();
    await page.getByLabel("Name").fill("VIP");
    await page.getByLabel("Price in rupees").fill("100");
    await page.getByLabel("Chat id, if the group is not listed").fill("-100555");
    await page.getByRole("button", { name: "Save plan" }).click();
    await expectFlash(page, "A plan named VIP already exists.");
    await expect(page.getByLabel("Price in rupees")).toHaveValue("100");

    await page.getByLabel("Name").fill("Basic");
    await page.getByLabel("Group title").fill("Basic group");
    await page.getByRole("button", { name: "Save plan" }).click();
    await expectFlash(page, "Basic saved.");
    await expect(page).toHaveURL(/\/plans\/\d+$/);

    await page.getByLabel("Price in rupees").fill("abc");
    await page.getByRole("button", { name: "Save plan" }).click();
    await expectFlash(page, "Price must be a whole number.");
    await page.getByLabel("Price in rupees").fill("249");
    await page.getByRole("switch").click();
    await page.getByRole("button", { name: "Save plan" }).click();
    await expectFlash(page, "Basic saved. The new price and group are used immediately.");
    // The old error is gone and the fields show what was saved.
    await expect(page.getByRole("status").filter({ hasText: "Price must be a whole number." })).toHaveCount(0);
    await expect(page.getByLabel("Price in rupees")).toHaveValue("249");
    await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "false");

    await page.getByRole("link", { name: "Back to plans" }).click();
    const row = page.getByRole("row").filter({ hasText: "Basic" });
    await expect(row).toContainText("₹249");
    await expect(row).toContainText("Disabled");
    await row.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("alertdialog")).toContainText("Delete this plan?");
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expectFlash(page, "Basic deleted.");
    await expect(page.getByRole("row").filter({ hasText: "Basic" })).toHaveCount(0);
  });

  await test.step("UPI: add, replace the QR, remove it, delete", async () => {
    await page.getByRole("link", { name: "UPI", exact: true }).click();
    await page.getByLabel("UPI ID").fill("second@upi");
    await page.getByRole("button", { name: "Add UPI" }).click();
    await expectFlash(page, "second@upi saved.");

    const card = page.locator("section").filter({ has: page.getByRole("heading", { name: "second@upi" }) });
    await card.getByRole("link", { name: "Edit" }).click();
    await expect(page.getByRole("heading", { name: "Edit UPI" })).toBeVisible();
    await page.locator('input[name="qr"]').setInputFiles(image("second.png"));
    await page.getByRole("button", { name: "Save UPI" }).click();
    await expectFlash(page, "UPI account saved.");
    await imageLoaded(page, "QR for second@upi");

    await card.getByRole("link", { name: "Edit" }).click();
    await page.getByRole("button", { name: "Remove QR" }).click();
    await expectFlash(page, "UPI QR removed.");
    await expect(page.getByText("No QR image.")).toBeVisible();

    await page.getByRole("button", { name: "Delete UPI" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expectFlash(page, "second@upi deleted.");
    const accounts = await sql<{ upi_id: string }>("select upi_id from upi_accounts");
    expect(accounts).toEqual([{ upi_id: "shop@upi" }]);
  });

  await test.step("proofs: add, reorder, remove", async () => {
    await page.getByRole("link", { name: "Proofs", exact: true }).click();
    await page.locator('input[name="proof"]').setInputFiles(image("second-proof.png"));
    await page.getByRole("button", { name: "Upload" }).click();
    await expectFlash(page, "Proof image added.");
    const before = (await sql<{ id: number }>("select id from proof_images order by sort_order")).map((row) => row.id);
    expect(before).toHaveLength(2);

    await page.getByRole("button", { name: "Move up" }).click();
    await expect(page.getByRole("button", { name: "Move down" })).toHaveCount(1);
    const after = (await sql<{ id: number }>("select id from proof_images order by sort_order")).map((row) => row.id);
    expect(after).toEqual([before[1], before[0]]);

    await page.getByRole("button", { name: "Remove" }).first().click();
    await expectFlash(page, "Proof image removed.");
    await expect(page.getByText("1 / 5 slots used")).toBeVisible();
  });

  await test.step("staff and password", async () => {
    await page.getByRole("link", { name: "Staff", exact: true }).click();
    await page.getByLabel("Username").fill("helper");
    await page.getByLabel("Password", { exact: true }).fill("helper-pass-1");
    await page.getByLabel("Confirm password").fill("helper-pass-1");
    await page.getByRole("button", { name: "Add staff" }).click();
    await expectFlash(page, "helper can now log in.");
    const row = page.getByRole("row").filter({ hasText: "helper" });
    await row.getByRole("button", { name: "Remove" }).click();
    await expectFlash(page, "Staff account removed.");

    await page.getByRole("link", { name: "Password", exact: true }).click();
    await page.getByLabel("Current password").fill("wrong-password");
    await page.getByLabel("New password", { exact: true }).fill("owner-pass-2");
    await page.getByLabel("Confirm new password").fill("owner-pass-2");
    await page.getByRole("button", { name: "Change password" }).click();
    await expectFlash(page, "The current password does not match.");
    await page.getByLabel("Current password").fill("owner-pass-1");
    await page.getByLabel("New password", { exact: true }).fill("owner-pass-2");
    await page.getByLabel("Confirm new password").fill("owner-pass-2");
    await page.getByRole("button", { name: "Change password" }).click();
    await expectFlash(page, "Password changed.");
  });

  await test.step("log out and back in", async () => {
    await page.getByRole("button", { name: "Log out owner" }).click();
    await expect(page).toHaveURL(/\/login$/);

    const stranger = await browser.newContext();
    const response = await stranger.request.get("/media/qr", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toMatch(/\/login$/);
    await stranger.close();

    await page.getByLabel("Username").fill("owner");
    await page.getByLabel("Password").fill("owner-pass-1");
    await page.getByRole("button", { name: "Log in" }).click();
    await expectFlash(page, "Those details do not match a staff account.");
    await expect(page.getByLabel("Username")).toHaveValue("owner");
    await page.getByLabel("Password").fill("owner-pass-2");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/$/);

    const qr = await page.request.get("/media/qr");
    expect(qr.status()).toBe(200);
    expect(qr.headers()["content-type"]).toBe("image/png");
    expect(await qr.body()).toEqual(PNG);
    expect(qr.headers()["cache-control"]).toBe("private, no-cache");
  });

  await test.step("support: reply, close, settings, categories", async () => {
    const stamp = new Date().toISOString();
    await sql(
      `insert into users (telegram_id, username, first_name, created_at, updated_at) values (777, 'buyer', 'Asha', $1, $1)`,
      [stamp],
    );
    const [{ id: ticketId }] = await sql<{ id: number }>(
      `insert into tickets (user_id, category_id, category_name, status, created_at, last_user_message_at, updated_at)
       values (777, 1, 'Payment Issue', 'open', $1, $1, $1) returning id`,
      [stamp],
    );
    await sql(`insert into ticket_messages (ticket_id, sender, message, created_at) values ($1, 'user', 'I paid but got nothing.', $2)`, [
      ticketId,
      stamp,
    ]);

    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page.getByRole("row").filter({ hasText: "Asha (@buyer)" })).toBeVisible();
    await page.getByRole("link", { name: `#${ticketId}` }).click();
    await expect(page.getByText("I paid but got nothing.")).toBeVisible();

    await page.getByLabel("Message to the user").fill("We are checking.");
    await page.getByRole("button", { name: "Send reply" }).click();
    await expectFlash(page, "Reply saved. The bot will send it to the user.");
    await expect(page.getByText("Staff · owner")).toBeVisible();
    const [reply] = await sql<{ delivered_at: string | null }>(
      "select delivered_at from ticket_messages where sender = 'staff'",
    );
    expect(reply.delivered_at).toBeNull();

    await page.getByRole("button", { name: "Close ticket" }).click();
    await expectFlash(page, `Ticket #${ticketId} is closed. The bot will tell the user.`);
    await expect(page.getByText("Closed", { exact: true })).toBeVisible();
    const [ticket] = await sql<{ status: string; pending_notice: string | null }>(
      "select status, pending_notice from tickets where id = $1",
      [ticketId],
    );
    expect(ticket.status).toBe("closed");
    expect(ticket.pending_notice).toContain(`#${ticketId}`);

    await page.getByRole("link", { name: "All tickets" }).click();
    await page.getByLabel("Days with no reply from the user").fill("0");
    await page.getByRole("button", { name: "Save auto-close" }).click();
    await expectFlash(page, "Auto-close is off. Tickets stay open until a staff member closes them.");

    await page.getByLabel("Add a category").fill("Refunds");
    await page.getByRole("button", { name: "Add category" }).click();
    await expectFlash(page, "Refunds added.");
    const refunds = page.locator("form").filter({ has: page.locator('input[value="Refunds"]') });
    await refunds.getByRole("button", { name: "Delete" }).click();
    await expectFlash(page, "Category removed.");
    await expect(page.locator('input[value="Refunds"]')).toHaveCount(0);
  });

  await test.step("files land where the bot reads them", async () => {
    const [upi] = await sql<{ qr_path: string }>("select qr_path from upi_accounts");
    expect(upi.qr_path).toMatch(/^s3:qr\/[0-9a-f]{32}\.png$/);
    const [settings] = await sql<{ upi_id: string; upi_qr_path: string; onboarding_complete: number }>(
      "select upi_id, upi_qr_path, onboarding_complete from settings",
    );
    expect(settings).toEqual({ upi_id: "shop@upi", upi_qr_path: upi.qr_path, onboarding_complete: 1 });
    const proofs = await sql<{ id: number; file_path: string }>("select id, file_path from proof_images");
    expect(proofs[0].file_path).toMatch(/^s3:proofs\/[0-9a-f]{32}\.png$/);
    const proof = await page.request.get(`/media/proofs/${proofs[0].id}`);
    expect(proof.status()).toBe(200);
    expect(await proof.body()).toEqual(PNG);
  });
});
