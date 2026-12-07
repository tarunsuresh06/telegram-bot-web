import "server-only";

import { backendShop } from "@/lib/backend-client";
import type { ProofImage } from "./types";

export const listProofImages = () => backendShop<ProofImage[]>("proofs");

export function moveProof(id: number, direction: -1 | 1, actor: number) {
  return backendShop<void>(`proofs/${id}?direction=${direction}`, "PATCH", actor);
}

export function removeProof(id: number, actor: number) {
  return backendShop<void>(`proofs/${id}`, "DELETE", actor);
}
