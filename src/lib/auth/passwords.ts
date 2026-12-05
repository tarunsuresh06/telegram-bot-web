import "server-only";
import { pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

// Same format as the old panel (bot/passwords.py), so existing staff hashes keep working:
// pbkdf2_sha256$<iterations>$<salt hex>$<digest hex>
const ALGORITHM = "pbkdf2_sha256";
const ITERATIONS = 200_000;
const MAX_ITERATIONS = 10_000_000;
const derive = promisify(pbkdf2);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const digest = await derive(Buffer.from(password, "utf8"), salt, ITERATIONS, 32, "sha256");
  return `${ALGORITHM}$${ITERATIONS}$${salt.toString("hex")}$${digest.toString("hex")}`;
}

const HEX = /^(?:[0-9a-fA-F]{2})+$/;

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4) return false;
  const [algorithm, rounds, saltHex, digestHex] = parts;
  if (algorithm !== ALGORITHM || !/^[0-9]+$/.test(rounds) || !HEX.test(saltHex) || !HEX.test(digestHex)) return false;
  const iterations = Number(rounds);
  if (iterations < 1 || iterations > MAX_ITERATIONS) return false;
  const expected = Buffer.from(digestHex, "hex");
  // Python compares the whole SHA-256 digest, so any other length never matches.
  if (expected.length !== 32) return false;
  const digest = await derive(Buffer.from(password, "utf8"), Buffer.from(saltHex, "hex"), iterations, 32, "sha256");
  return timingSafeEqual(digest, expected);
}
