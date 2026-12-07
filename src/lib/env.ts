import "server-only";
import { z } from "zod";

const schema = z.object({
  SESSION_SECRET: z
    .string()
    .trim()
    .min(32, "SESSION_SECRET must be at least 32 characters. Generate one with: openssl rand -base64 32"),
  BOT_USERNAME: z.string().trim().optional(),
  BACKEND_API_URL: z.string().trim(),
  PANEL_API_TOKEN: z.string().trim(),
}).superRefine((values, ctx) => {
  const url = values.BACKEND_API_URL;
  const token = values.PANEL_API_TOKEN;
  const parsed = URL.parse(url);
  if (!parsed || !["http:", "https:"].includes(parsed.protocol) || parsed.origin !== parsed.href.slice(0, -1)) {
    ctx.addIssue({ code: "custom", path: ["BACKEND_API_URL"], message: "Set an HTTP origin." });
  }
  if (!token || !/^[!-~]{32,}$/.test(token)) {
    ctx.addIssue({ code: "custom", path: ["PANEL_API_TOKEN"], message: "Set the panel service credential." });
  }
});

export type Env = {
  sessionSecret: Uint8Array;
  botUsername: string;
  secureCookies: boolean;
  backendUrl: string;
  backendToken: string;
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
  cached = {
    sessionSecret: new TextEncoder().encode(values.SESSION_SECRET),
    botUsername: (values.BOT_USERNAME || "weekndsupport_bot").replace(/^@/, ""),
    backendUrl: values.BACKEND_API_URL.replace(/\/$/, ""),
    backendToken: values.PANEL_API_TOKEN,
    secureCookies: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
  };
  return cached;
}
