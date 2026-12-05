// Creates a fresh database and files root for the end-to-end run. The web server
// command runs this first, because the app checks the schema revision on start.
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL;
const filesRoot = process.env.FILES_ROOT;
if (!url || !filesRoot) throw new Error("DATABASE_URL and FILES_ROOT must be set.");

const name = decodeURIComponent(new URL(url).pathname.slice(1));
if (!/_e2e$/.test(name)) throw new Error(`Refusing to reset ${name}: the e2e database name must end in _e2e.`);

const admin = new URL(url);
admin.pathname = "/postgres";
const server = new pg.Client({ connectionString: admin.toString() });
await server.connect();
await server.query(`drop database if exists "${name}" with (force)`);
await server.query(`create database "${name}"`);
await server.end();

const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(await readFile(path.join(import.meta.dirname, "..", "schema.sql"), "utf8"));
await client.end();

await rm(filesRoot, { recursive: true, force: true });
await mkdir(path.join(filesRoot, "data"), { recursive: true });
console.log(`Prepared ${name} and ${filesRoot}`);
