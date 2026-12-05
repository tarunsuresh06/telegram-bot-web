import "server-only";
import { sql } from "drizzle-orm";

import { warnWithoutToken } from "@/lib/telegram";
import { db } from "./client";
import { EXPECTED_SCHEMA_REVISION } from "./revision";

export async function checkSchemaRevision(): Promise<void> {
  let found: string | null = null;
  try {
    const result = await db().execute<{ version_num: string }>(sql`select version_num from alembic_version`);
    found = result.rows[0]?.version_num ?? null;
  } catch (error) {
    const code = (error as { cause?: { code?: string }; code?: string }).cause?.code ?? (error as { code?: string }).code;
    // 42P01: alembic_version does not exist yet.
    if (code !== "42P01") throw error;
  }
  if (found !== EXPECTED_SCHEMA_REVISION) {
    throw new Error(
      `The database schema is at revision ${found ?? "none"}, but this panel needs ${EXPECTED_SCHEMA_REVISION}. ` +
        "Start the bot first so it migrates the database, or update this panel.",
    );
  }
  warnWithoutToken();
}
