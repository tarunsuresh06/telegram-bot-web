import { afterEach, expect, it, vi } from "vitest";
import { setupTestDatabase } from "./harness";
import { restore, savePost, deletePost } from "@/app/(console)/content/actions";
import { resetAll } from "@/app/(console)/content/reset";
import { hashPassword } from "@/lib/auth/passwords";

const session = vi.hoisted(() => ({ id: 1, username: "owner" }));
const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/media-storage", () => ({
  mediaStorage: () => ({ client: { send }, bucket: "test" }),
}));
vi.mock("@/lib/auth/gate", () => ({ gate: async () => session }));
vi.mock("@/lib/flash", () => ({ setFlash: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ endSession: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error("redirect " + url);
  },
}));

const h = setupTestDatabase();
afterEach(() => {
  vi.unstubAllEnvs();
  send.mockReset();
});
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};

it("allows staff to manage posts and reserves a complete ordered snapshot for the Main Admin", async () => {
  vi.stubEnv("MAIN_ADMIN_STAFF_ID", "2");
  await h.query(
    "INSERT INTO groups(chat_id,created_at,updated_at) VALUES (-101,'now','now'),(-102,'now','now')",
  );
  await h.query("INSERT INTO archive_sources(group_id,scanned) VALUES(1,true),(2,true)");
  await expect(savePost(1, null, form({ caption: "first" }))).rejects.toThrow("redirect");
  await expect(savePost(1, null, form({ caption: "remove" }))).rejects.toThrow("redirect");
  await expect(savePost(1, "1", form({ caption: "edited" }))).rejects.toThrow("redirect");
  await expect(deletePost(1, "2")).rejects.toThrow("redirect");
  expect((await h.query("SELECT caption FROM archive_posts WHERE NOT deleted")).rows).toEqual([
    { caption: "edited" },
  ]);
  const dest = form({ destination: "2" });
  await expect(restore(1, dest)).rejects.toThrow("Main Admin");
  vi.stubEnv("MAIN_ADMIN_STAFF_ID", "1");
  await expect(restore(1, dest)).rejects.toThrow("redirect");
  expect((await h.query("SELECT post FROM archive_deliveries")).rows).toEqual([{ post: "1" }]);
  await expect(deletePost(1, "1")).rejects.toThrow("redirect");
  expect((await h.query("SELECT deleted FROM archive_posts WHERE id=1")).rows[0].deleted).toBe(false);
});

it("requires Main Admin and password, then wipes records and media without recycling session IDs", async () => {
  vi.stubEnv("MAIN_ADMIN_STAFF_ID", "2");
  const passwordHash = await hashPassword("owner password");
  await h.query(
    "INSERT INTO staff(username,password_hash,created_at,updated_at) VALUES ('owner',$1,'now','now')",
    [passwordHash],
  );
  await h.query("INSERT INTO users(telegram_id,created_at,updated_at) VALUES(42,'now','now')");
  const request = form({
    confirmation: "RESET ALL DATA",
    password: "owner password",
  });
  await expect(resetAll(request)).rejects.toThrow("Main Admin");
  vi.stubEnv("MAIN_ADMIN_STAFF_ID", "1");
  await expect(resetAll(form({ confirmation: "RESET ALL DATA", password: "wrong" }))).rejects.toThrow(
    "redirect /content",
  );
  expect(send).not.toHaveBeenCalled();
  send
    .mockResolvedValueOnce({
      Versions: [{ Key: "archive/old", VersionId: "v1" }],
    })
    .mockResolvedValue({});
  await expect(resetAll(request)).rejects.toThrow("redirect /setup");
  expect(send.mock.calls.at(-1)![0].input.Delete.Objects).toEqual([{ Key: "archive/old", VersionId: "v1" }]);
  for (const table of ["staff", "users", "archive_posts"])
    expect((await h.query("SELECT * FROM " + table)).rowCount).toBe(0);
  expect((await h.query("SELECT nextval('staff_id_seq') AS id")).rows[0].id).toBe("2");
});
