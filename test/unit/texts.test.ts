import { describe, expect, it } from "vitest";

import { staffReplyForUser, ticketAutoClosedText, ticketClosedText } from "@/lib/bot-texts";
import { MAX_IMAGE_BYTES } from "@/lib/constants";
import { displayUser, stamp } from "@/lib/format";
import { imageExtension } from "@/lib/uploads";

describe("bot texts", () => {
  it("match bot/messages.py", () => {
    expect(ticketClosedText(7)).toBe("Ticket #7 is closed. Send /support if you need to open a new one.");
    expect(ticketAutoClosedText(7, 1)).toBe("Ticket #7 was closed after 1 day with no reply from you. Send /support to open a new one.");
    expect(ticketAutoClosedText(7, 3)).toContain("after 3 days");
    expect(staffReplyForUser(7, "Hi")).toBe("Support reply on ticket #7:\n\nHi");
    const long = staffReplyForUser(7, "x".repeat(5000));
    expect(Array.from(long)).toHaveLength(4096);
    expect(long.endsWith("…")).toBe(true);
  });

  it("names users like display_user()", () => {
    const user = { telegramId: 10, username: null, firstName: null, lastName: null };
    expect(displayUser(user)).toBe("User 10");
    expect(displayUser({ ...user, firstName: "Ada", lastName: "Lovelace", username: "ada" })).toBe("Ada Lovelace (@ada)");
    expect(displayUser({ ...user, username: "ada" })).toBe("@ada");
  });

  it("formats stamps like _stamp()", () => {
    expect(stamp("2026-12-05T14:03:09.5+00:00")).toBe("05 Dec 2026, 14:03 UTC");
    expect(stamp(null)).toBe("—");
    expect(stamp("garbage")).toBe("garbage");
  });
});

describe("image size limit", () => {
  it("matches the 5 MB a file dialog shows", () => {
    expect(MAX_IMAGE_BYTES).toBe(5 * 1024 * 1024);
    expect(MAX_IMAGE_BYTES).toBeGreaterThan(5_000_000);
  });
});

describe("imageExtension", () => {
  it("detects images from their first bytes", () => {
    const bytes = (...values: number[]) => new Uint8Array(values);
    const ascii = (text: string) => new TextEncoder().encode(text);
    expect(imageExtension(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe(".png");
    expect(imageExtension(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe(".jpg");
    expect(imageExtension(ascii("GIF89a..."))).toBe(".gif");
    expect(imageExtension(ascii("RIFF0000WEBPVP8 "))).toBe(".webp");
    expect(imageExtension(ascii("%PDF-1.7"))).toBeNull();
    expect(imageExtension(new Uint8Array())).toBeNull();
  });
});
