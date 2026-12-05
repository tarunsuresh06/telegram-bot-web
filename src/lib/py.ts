// Helpers that reproduce the Python behaviour the bot relies on, so both
// services read and write the same values.

const pad = (value: number, width = 2) => String(value).padStart(width, "0");

/** datetime.isoformat() for a UTC datetime, e.g. 2026-12-05T09:30:15.123000+00:00. */
export function pyIso(date: Date): string {
  const base =
    `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
  const millis = date.getUTCMilliseconds();
  // Python drops the fraction when the microseconds are zero.
  return millis ? `${base}.${pad(millis, 3)}000+00:00` : `${base}+00:00`;
}

export function pyIsoNow(): string {
  return pyIso(new Date());
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(Z|[+-]\d{2}:?\d{2})?$/;

/** datetime.fromisoformat(); a value without an offset is treated as UTC. */
export function parsePyIso(value: string): Date | null {
  const match = ISO.exec(value.trim());
  if (!match) return null;
  const [, y, mo, d, h, mi, s = "0", fraction = "", zone] = match;
  const millis = Number(fraction.padEnd(3, "0").slice(0, 3));
  let time = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s), millis);
  if (zone && zone !== "Z") {
    const sign = zone.startsWith("-") ? -1 : 1;
    const digits = zone.slice(1).replace(":", "");
    const offsetMinutes = Number(digits.slice(0, 2)) * 60 + Number(digits.slice(2, 4));
    time -= sign * offsetMinutes * 60_000;
  }
  const date = new Date(time);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** len() of a Python str: code points, not UTF-16 units. */
export function cpLen(value: string): number {
  // Each surrogate pair is one code point, so subtract the trailing halves.
  let pairs = 0;
  for (let index = 0; index < value.length; index++) {
    const unit = value.charCodeAt(index);
    if (unit >= 0xdc00 && unit <= 0xdfff && index > 0) {
      const previous = value.charCodeAt(index - 1);
      if (previous >= 0xd800 && previous <= 0xdbff) pairs++;
    }
  }
  return value.length - pairs;
}

/** value[:limit] on a Python str. */
export function cpSlice(value: string, limit: number): string {
  return Array.from(value).slice(0, limit).join("");
}

// The characters str.strip() removes (str.isspace()).
const SPACE = "[\\t\\n\\v\\f\\r \\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]";
const LEADING = new RegExp(`^${SPACE}+`, "u");
const TRAILING = new RegExp(`${SPACE}+$`, "u");

/** str.strip() */
export function pyStrip(value: string): string {
  return value.replace(LEADING, "").replace(TRAILING, "");
}

export function utf8Bytes(value: string): number {
  return Buffer.byteLength(value, "utf8");
}
