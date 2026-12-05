import { describe, expect, it } from "vitest";

import { hashPassword, verifyPassword } from "@/lib/auth/passwords";

// Made with Python's hashlib.pbkdf2_hmac, the same way bot/passwords.py did.
const PYTHON_HASH =
  "pbkdf2_sha256$200000$00112233445566778899aabbccddeeff$fbedad32e7838146932286e8e865b3c3fbbc916b6c6910c819eef6585160c504";

describe("staff passwords", () => {
  it("accepts a hash made by the old Python panel", async () => {
    expect(await verifyPassword("correct-horse ✓", PYTHON_HASH)).toBe(true);
    expect(await verifyPassword("correct-horse", PYTHON_HASH)).toBe(false);
  });

  it("round-trips its own hashes in the same format", async () => {
    const stored = await hashPassword("another-pass");
    expect(stored).toMatch(/^pbkdf2_sha256\$200000\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    expect(await verifyPassword("another-pass", stored)).toBe(true);
  });

  it("rejects malformed or foreign hashes", async () => {
    for (const stored of ["", "bcrypt$x", "pbkdf2_sha256$abc$00$00", PYTHON_HASH.slice(0, -2), "pbkdf2_sha1$1$00$00"]) {
      expect(await verifyPassword("correct-horse ✓", stored)).toBe(false);
    }
  });
});
