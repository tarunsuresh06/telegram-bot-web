/** A problem to show to the staff member, like Python's ValueError in the old repository. */
export class UserError extends Error {
  override name = "UserError";
}

/** The row does not exist, like Python's KeyError in the old repository. */
export class NotFoundError extends Error {
  override name = "NotFoundError";
}

/**
 * True for any SQLSTATE class 23 error (unique, check, not-null, foreign key),
 * which psycopg raised as IntegrityError. Drizzle wraps the driver error in `cause`.
 */
export function isIntegrityError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth++) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && code.startsWith("23")) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}
