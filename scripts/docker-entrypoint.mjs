// A Dokploy volume mounted on DATA_DIR is often owned by root. The server runs
// as uid 1000, the same user as the bot, so hand the folder over before listen.
import { spawn } from "node:child_process";
import { lchown, mkdir, readdir } from "node:fs/promises";
import path from "node:path";

const DATA_DIR = process.env.DATA_DIR || "/app/data";
const APP_UID = 1000;
const APP_GID = 1000;

async function giveToApp(dir) {
  await lchown(dir, APP_UID, APP_GID);
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const child = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      await lchown(child, APP_UID, APP_GID);
      continue;
    }
    if (entry.isDirectory()) await giveToApp(child);
    else await lchown(child, APP_UID, APP_GID);
  }
}

async function prepareDataDir() {
  if (typeof process.getuid !== "function" || process.getuid() !== 0) return;
  try {
    await mkdir(path.join(DATA_DIR, "qr"), { recursive: true });
    await mkdir(path.join(DATA_DIR, "proofs"), { recursive: true });
    await giveToApp(DATA_DIR);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Could not prepare ${DATA_DIR} for uploads: ${message}`);
  }
}

function serverArgs(argv) {
  const args = argv.slice(2);
  if (args[0] === "node" || args[0] === "nodejs") return args.slice(1);
  return args.length > 0 ? args : ["server.js"];
}

await prepareDataDir();

const drop = typeof process.getuid === "function" && process.getuid() === 0;
const child = spawn(process.execPath, serverArgs(process.argv), {
  stdio: "inherit",
  cwd: "/app",
  env: drop ? { ...process.env, HOME: "/home/node" } : process.env,
  uid: drop ? APP_UID : undefined,
  gid: drop ? APP_GID : undefined,
});

for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"]) {
  process.on(signal, () => {
    if (!child.killed) child.kill(signal);
  });
}

child.on("error", (error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal === "SIGTERM") process.exit(143);
  if (signal === "SIGINT") process.exit(130);
  process.exit(code ?? 1);
});
