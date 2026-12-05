import "server-only";
import path from "node:path";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().trim().min(1, "DATABASE_URL is required."),
  // Only set by the tests, to give each test file its own schema.
  DATABASE_SEARCH_PATH: z.string().trim().optional(),
  SESSION_SECRET: z
    .string()
    .trim()
    .min(32, "SESSION_SECRET must be at least 32 characters. Generate one with: openssl rand -base64 32"),
  // The bot's project root. File paths stored in the database are relative to it.
  FILES_ROOT: z.string().trim().min(1, "FILES_ROOT is required. Point it at the bot's project folder."),
  DATA_DIR: z.string().trim().optional(),
  BOT_TOKEN: z.string().trim().optional(),
  BOT_USERNAME: z.string().trim().optional(),
});

export type Env = {
  databaseUrl: string;
  databaseSearchPath: string;
  sessionSecret: Uint8Array;
  filesRoot: string;
  dataDir: string;
  botToken: string;
  botUsername: string;
  secureCookies: boolean;
};

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid environment.\n${problems.join("\n")}`);
  }
  const values = parsed.data;
  const filesRoot = path.resolve(values.FILES_ROOT);
  const dataDir = values.DATA_DIR ? path.resolve(filesRoot, values.DATA_DIR) : path.join(filesRoot, "data");
  cached = {
    databaseUrl: values.DATABASE_URL,
    databaseSearchPath: values.DATABASE_SEARCH_PATH || "public",
    sessionSecret: new TextEncoder().encode(values.SESSION_SECRET),
    filesRoot,
    dataDir,
    botToken: values.BOT_TOKEN ?? "",
    botUsername: (values.BOT_USERNAME || "weekndsupport_bot").replace(/^@/, ""),
    secureCookies: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
  };
  return cached;
}

export function resetEnvForTests(): void {
  cached = undefined;
}
