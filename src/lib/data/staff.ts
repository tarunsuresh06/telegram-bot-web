import "server-only";

import { backendStaff } from "@/lib/backend-client";
import type { StaffAccount } from "./types";

function staffHeader(actor: number) {
  return { "X-Staff-Id": String(actor) };
}

function post(body: object, actor?: number): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(actor === undefined ? {} : staffHeader(actor)) },
    body: JSON.stringify(body),
  };
}

export function countStaff(): Promise<number> {
  return backendStaff("staff/count");
}

export function listStaff(actor: number): Promise<StaffAccount[]> {
  return backendStaff("staff", { headers: staffHeader(actor) });
}

export async function getStaff(staffId: number): Promise<StaffAccount | null> {
  if (!Number.isInteger(staffId) || staffId < 1 || staffId > 2_147_483_647) return null;
  return backendStaff(`staff/${staffId}`);
}

export function authenticateStaff(username: string, password: string): Promise<StaffAccount | null> {
  return backendStaff("staff/login", post({ username, password }));
}

export function bootstrapStaff(username: string, password: string): Promise<StaffAccount> {
  return backendStaff("staff/bootstrap", post({ username, password }));
}

export function createStaff(actor: number, username: string, password: string): Promise<StaffAccount> {
  return backendStaff("staff", post({ username, password }, actor));
}

export function changeStaffPassword(actor: number, currentPassword: string, newPassword: string | null): Promise<boolean> {
  return backendStaff("staff/password", post({ currentPassword, newPassword }, actor));
}

export function deleteStaff(actor: number, staffId: number): Promise<void> {
  return backendStaff(`staff/${staffId}`, { method: "DELETE", headers: staffHeader(actor) });
}
