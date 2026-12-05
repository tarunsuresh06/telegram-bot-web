import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { env } from "@/lib/env";
import * as schema from "./schema";

export type Db = NodePgDatabase<typeof schema>;
// A transaction handle has the same query API as the database.
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type Conn = Db | Tx;

type Holder = { pool?: Pool; db?: Db };
const holder = globalThis as typeof globalThis & { __shopDb?: Holder };

function quoteIdent(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

export function db(): Db {
  const state = (holder.__shopDb ??= {});
  if (!state.db) {
    const { databaseUrl, databaseSearchPath } = env();
    state.pool = new Pool({
      connectionString: databaseUrl,
      connectionTimeoutMillis: 10_000,
      options: `-c search_path=${quoteIdent(databaseSearchPath)}`,
    });
    state.db = drizzle(state.pool, { schema });
  }
  return state.db;
}

export async function closeDb(): Promise<void> {
  const state = holder.__shopDb;
  if (state?.pool) await state.pool.end();
  holder.__shopDb = {};
}
