import { afterEach, expect, test, vi } from "vitest";
import { getGroupByChatId, renameGroup } from "@/lib/data/groups";
import { saveMessages } from "@/lib/data/messages";
import { listAllPlans } from "@/lib/data/plans";
import { setOnboardingStep } from "@/lib/data/settings";
import { authenticateStaff, createStaff, deleteStaff } from "@/lib/data/staff";
import { addStaffMessage, closeTicket, listTickets } from "@/lib/data/tickets";

vi.mock("@/lib/env", () => ({
  env: () => ({ backendUrl: "http://backend", backendToken: "panel-token" }),
}));

afterEach(() => vi.unstubAllGlobals());

test("uses the panel credential, disables caching, and preserves a missing row", async () => {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(null));
  vi.stubGlobal("fetch", fetchMock);
  await expect(getGroupByChatId(-1001)).resolves.toBeNull();
  expect(fetchMock).toHaveBeenCalledWith("http://backend/v1/groups/by-chat-id/-1001", expect.objectContaining({
    cache: "no-store",
    redirect: "manual",
    headers: { Authorization: "Bearer panel-token" },
  }));
});

test("surfaces shop network, 503, deadline and credential failures without retries", async () => {
  const fetchMock = vi.fn()
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementationOnce((_url, { signal }: RequestInit) => new Promise((_resolve, reject) => {
      signal!.addEventListener("abort", () => reject(signal!.reason), { once: true });
    }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(listAllPlans()).rejects.toThrow("temporarily unavailable");
  await expect(saveMessages({ welcome: "Hi" }, 7)).rejects.toThrow("temporarily unavailable");
  await expect(setOnboardingStep("plan", 7)).rejects.toThrow();
  await expect(renameGroup(3, "Name", 7)).rejects.toThrow("401");
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(fetchMock).toHaveBeenNthCalledWith(2, "http://backend/v1/shop/messages", expect.objectContaining({
    method: "PATCH",
    headers: {
      Authorization: "Bearer panel-token",
      "Content-Type": "application/json",
      "X-Staff-Id": "7",
    },
    body: JSON.stringify({ welcome: "Hi" }),
  }));
});

test("staff requests surface service failures without retrying or falling back", async () => {
  const fetchMock = vi.fn()
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(new Response(null, { status: 403 }));
  vi.stubGlobal("fetch", fetchMock);

  await expect(authenticateStaff("owner", "example-password")).rejects.toThrow("temporarily unavailable");
  await expect(createStaff(7, "editor", "example-password")).rejects.toThrow("temporarily unavailable");
  await expect(deleteStaff(7, 8)).rejects.toThrow("403");
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(fetchMock).toHaveBeenNthCalledWith(2, "http://backend/v1/staff", expect.objectContaining({
    method: "POST",
    headers: {
      Authorization: "Bearer panel-token",
      "Content-Type": "application/json",
      "X-Staff-Id": "7",
    },
    body: JSON.stringify({ username: "editor", password: "example-password" }),
  }));
});

test("support reads carry the staff actor and failed writes surface once", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json([]))
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetchMock);
  await expect(listTickets("closed", 7)).resolves.toEqual([]);
  await expect(addStaffMessage(11, "Reply", 7)).rejects.toThrow("temporarily unavailable");
  await expect(closeTicket(11, 7)).rejects.toThrow("temporarily unavailable");
  expect(fetchMock).toHaveBeenCalledTimes(3);
  expect(fetchMock).toHaveBeenNthCalledWith(1, "http://backend/v1/support/tickets?status=closed", expect.objectContaining({
    method: "GET", headers: { Authorization: "Bearer panel-token", "X-Staff-Id": "7" },
  }));
  expect(fetchMock).toHaveBeenNthCalledWith(2, "http://backend/v1/support/tickets/11/reply", expect.objectContaining({
    method: "POST", body: JSON.stringify({ message: "Reply" }),
  }));
});
