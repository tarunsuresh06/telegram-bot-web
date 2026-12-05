import { describe, expect, it } from "vitest";

import {
  limitedText,
  messageBodies,
  newAccount,
  optionalPaymentLimit,
  parseUpiForm,
  passwordPair,
  planForm,
  postedPlan,
  wholeNumber,
} from "@/lib/forms";

const form = (entries: Record<string, string | string[]>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    for (const item of Array.isArray(value) ? value : [value]) data.append(key, item);
  }
  return data;
};

const error = (result: { ok: boolean; error?: string }) => (result.ok ? null : result.error);

describe("limitedText", () => {
  it("normalises CRLF before counting code points", () => {
    expect(limitedText("a\r\nb", 3, "Name")).toEqual({ ok: true, value: "a\nb" });
    expect(error(limitedText("😀😀😀😀", 3, "Name"))).toBe("Name must be 3 characters or fewer.");
    expect(error(limitedText(null, 3, "Name"))).toBe("Name must be text.");
  });
});

describe("wholeNumber", () => {
  it("follows the old panel's rules", () => {
    expect(wholeNumber(" 05 ", "Price", { min: 0, max: 10 })).toEqual({ ok: true, value: 5 });
    expect(error(wholeNumber("+5", "Price", { min: 0, max: 10 }))).toBe("Price must be a whole number.");
    expect(error(wholeNumber("1.5", "Price", { min: 0, max: 10 }))).toBe("Price must be a whole number.");
    expect(error(wholeNumber("0", "Group ID", { min: -5, max: 5, allowZero: false }))).toBe("Group ID cannot be 0.");
    expect(error(wholeNumber("11", "Price", { min: 0, max: 10 }))).toBe("Price is out of range.");
  });

  it("treats a blank payment limit as no limit", () => {
    expect(optionalPaymentLimit("  ")).toEqual({ ok: true, value: null });
    expect(error(optionalPaymentLimit("0"))).toBe("Payments per 24 hours cannot be 0.");
    expect(error(optionalPaymentLimit("1000001"))).toBe("Payments per 24 hours is out of range.");
  });
});

describe("parseUpiForm", () => {
  it("reads the Active box only when the form rendered it", () => {
    const unchecked = parseUpiForm(form({ upi_id: " shop@upi ", active_field: "1" }));
    expect(unchecked).toEqual({ ok: true, value: { upiId: "shop@upi", dailyPaymentLimit: null, isActive: false } });
    const checked = parseUpiForm(form({ upi_id: "shop@upi", active_field: "1", is_active: "1", daily_payment_limit: "4" }));
    expect(checked).toEqual({ ok: true, value: { upiId: "shop@upi", dailyPaymentLimit: 4, isActive: true } });
    expect(parseUpiForm(form({ upi_id: "shop@upi" }))).toMatchObject({ value: { isActive: true } });
  });

  it("requires an ID of 100 characters or fewer", () => {
    expect(error(parseUpiForm(form({ upi_id: "   " })))).toBe("Enter the UPI ID.");
    expect(error(parseUpiForm(form({ upi_id: "x".repeat(101) })))).toBe("UPI ID must be 100 characters or fewer.");
  });
});

describe("planForm", () => {
  const noTitle = async () => null;
  const base = { name: " VIP ", description: " Access ", price_inr: "499", group_chat_id: "-1001", group_title: "", sort_order: "1", is_active: "1" };

  it("prefers the chosen group and strips text", async () => {
    const result = await planForm(form({ ...base, known_group: "-1002" }), noTitle);
    expect(result).toEqual({
      ok: true,
      value: { name: "VIP", description: "Access", priceInr: 499, groupChatId: -1002, groupTitle: "", sortOrder: 1, isActive: true },
    });
  });

  it("keeps the stored group title when none is posted", async () => {
    const result = await planForm(form(base), async () => "Existing");
    expect(result).toMatchObject({ value: { groupTitle: "Existing" } });
  });

  it("reports the first problem in field order", async () => {
    expect(error(await planForm(form({ ...base, name: " " }), noTitle))).toBe("Enter a plan name.");
    expect(error(await planForm(form({ ...base, price_inr: "abc" }), noTitle))).toBe("Price must be a whole number.");
    expect(error(await planForm(form({ ...base, group_chat_id: "" }), noTitle))).toBe(
      "Choose a group the bot is in, or enter its chat id.",
    );
    expect(error(await planForm(form({ ...base, group_chat_id: "0" }), noTitle))).toBe("Group ID cannot be 0.");
    expect(error(await planForm(form({ ...base, sort_order: "200000" }), noTitle))).toBe("Sort order is out of range.");
  });

  it("echoes the posted values for the form", () => {
    expect(postedPlan(form({ ...base, known_group: " -1002 " }))).toMatchObject({ groupChatId: "-1002", isActive: true });
  });
});

describe("accounts and messages", () => {
  it("checks usernames, then passwords", () => {
    expect(error(newAccount(form({ username: "ab", password: "x", confirm: "x" })))).toBe(
      "Username must be 3 to 32 letters, numbers, or underscores.",
    );
    expect(error(passwordPair(form({ password: "short", confirm: "short" })))).toBe("Password must be 8 to 200 characters.");
    expect(error(passwordPair(form({ password: "long-enough", confirm: "different" })))).toBe("The passwords do not match.");
    expect(newAccount(form({ username: " owner_1 ", password: "long-enough", confirm: "long-enough" }))).toEqual({
      ok: true,
      value: { username: "owner_1", password: "long-enough" },
    });
  });

  it("limits each message to 3500 characters", () => {
    const result = messageBodies(form({ welcome: "x".repeat(3501), short_info: "", approved: "", rejected: "" }));
    expect(error(result)).toBe("Welcome message must be 3500 characters or fewer.");
  });
});
