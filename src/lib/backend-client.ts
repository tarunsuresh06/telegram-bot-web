import "server-only";

import { BackendUnavailable, NotFoundError, UserError } from "@/lib/data/errors";
import { env } from "@/lib/env";

async function request(path: string, origin: string, token: string, signal: AbortSignal, init: RequestInit = {}) {
  let response: Response;
  try {
    response = await fetch(`${origin}/v1/${path}`, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "manual",
      signal,
    });
  } catch (cause) {
    throw new BackendUnavailable({ cause });
  }
  if (response.status >= 500) throw new BackendUnavailable({ cause: new Error(`Backend returned ${response.status}.`) });
  return response;
}

export async function checkBackendReadiness(): Promise<void> {
  const { backendUrl, backendToken } = env();
  const response = await request("ready", backendUrl, backendToken, AbortSignal.timeout(8000));
  if (!response.ok) throw new BackendUnavailable();
  const result = await response.json();
  if (result?.status !== "ok" || result.apiVersion !== 1 || result.service !== "panel") throw new BackendUnavailable();
}

export async function backendStaff<T>(path: string, init?: RequestInit): Promise<T> {
  const { backendUrl, backendToken } = env();
  const response = await request(path, backendUrl, backendToken, AbortSignal.timeout(1500), init);
  if (response.status === 404) throw new NotFoundError("Staff account not found.");
  if (response.status === 409) {
    const { detail } = await response.json();
    throw new UserError(detail);
  }
  if (!response.ok) throw new Error(`Staff API returned ${response.status}.`);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export async function backendShop<T>(path: string, method = "GET", actor?: number, body?: object): Promise<T> {
  const { backendUrl, backendToken } = env();
  const response = await request(path, backendUrl, backendToken, AbortSignal.timeout(1500), {
    method,
    headers: {
      ...(actor === undefined ? {} : { "X-Staff-Id": String(actor) }),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 404) throw new NotFoundError("Shop record not found.");
  if (response.status === 409) throw new UserError((await response.json()).detail);
  if (!response.ok) throw new Error(`Shop API returned ${response.status}.`);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export async function backendMedia(path: string, init: RequestInit = {}) {
  const { backendUrl, backendToken } = env();
  const response = await request(`media/${path}`, backendUrl, backendToken, AbortSignal.timeout(8000), init);
  if (response.status === 404) return null;
  if (init.method !== "HEAD" && [409, 413, 415].includes(response.status)) {
    throw new UserError((await response.json()).detail);
  }
  if (!response.ok) throw new Error(`Media API returned ${response.status}.`);
  return response;
}
