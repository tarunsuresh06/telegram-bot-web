// Gives each database test a fresh schema loaded from test/schema.sql, which is a
// snapshot of the schema the bot's migrations create (with their seed rows).
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import { afterEach, beforeEach } from "vitest";

import { closeDb } from "@/lib/db/client";
import { resetEnvForTests } from "@/lib/env";

function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("Set TEST_DATABASE_URL to a PostgreSQL database the tests may create schemas in.");
  return url;
}

async function ensureDatabase(url: string): Promise<void> {
  const target = new URL(url);
  const name = decodeURIComponent(target.pathname.slice(1));
  const admin = new URL(url);
  admin.pathname = "/postgres";
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const found = await client.query("select 1 from pg_database where datname = $1", [name]);
    if (found.rowCount === 0) await client.query(`create database "${name.replaceAll('"', '""')}"`);
  } finally {
    await client.end();
  }
}

let ensured = false;

export type Harness = { schema: string; filesRoot: string; query: (text: string, values?: unknown[]) => Promise<pg.QueryResult> };

/** Registers beforeEach/afterEach hooks and returns the current test's harness. */
export function setupTestDatabase(): Harness {
  const current = {} as Harness;
  let client: pg.Client | undefined;

  beforeEach(async () => {
    const url = testDatabaseUrl();
    if (!ensured) {
      await ensureDatabase(url);
      ensured = true;
    }
    const schema = `t${randomUUID().replaceAll("-", "")}`;
    client = new pg.Client({ connectionString: url });
    await client.connect();
    await client.query(`create schema ${schema}`);
    await client.query(`set search_path to ${schema}`);
    await client.query(await readFile(path.join(import.meta.dirname, "..", "schema.sql"), "utf8"));
    const filesRoot = await mkdtemp(path.join(os.tmpdir(), "shop-web-test-"));

    process.env.DATABASE_URL = url;
    process.env.DATABASE_SEARCH_PATH = schema;
    process.env.FILES_ROOT = filesRoot;
    process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-1234";
    delete process.env.DATA_DIR;
    delete process.env.BOT_TOKEN;
    resetEnvForTests();

    const connection = client;
    Object.assign(current, {
      schema,
      filesRoot,
      query: (text: string, values?: unknown[]) => connection.query(text, values),
    });
  });

  afterEach(async () => {
    await closeDb();
    if (client) {
      await client.query(`drop schema if exists ${current.schema} cascade`);
      await client.end();
      client = undefined;
    }
    if (current.filesRoot) await rm(current.filesRoot, { recursive: true, force: true });
  });

  return current;
}
