import { checkBackendReadiness } from "@/lib/backend-client";

export async function GET(): Promise<Response> {
  try {
    await checkBackendReadiness();
    return new Response("Ready", { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response("Shop service unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
