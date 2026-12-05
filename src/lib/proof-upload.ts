import "server-only";
import { randomBytes } from "node:crypto";

import { MAX_PROOF_IMAGES } from "./constants";
import { UserError } from "./data/errors";
import { addProof, listProofImages, removeProof } from "./data/proofs";
import { deleteStoredFile, proofsDir, readUpload, saveImage } from "./uploads";

/** _save_proof_upload: stores the posted `proof` image. Returns an error to show, or null. */
export async function saveProofUpload(form: FormData): Promise<string | null> {
  if ((await listProofImages()).length >= MAX_PROOF_IMAGES) return `At most ${MAX_PROOF_IMAGES} proof images are allowed.`;
  const data = await readUpload(form.get("proof"));
  if (!data) return "Choose an image to upload.";
  let stored: string | null = null;
  try {
    stored = await saveImage(data, proofsDir(), randomBytes(8).toString("hex"));
    await addProof(stored);
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    if (stored) await deleteStoredFile(stored, proofsDir());
    return error.message;
  }
  return null;
}

/** Removes a proof and its file. False when it was already gone. */
export async function removeProofAndFile(proofId: number): Promise<boolean> {
  const stored = await removeProof(proofId);
  if (stored === null) return false;
  await deleteStoredFile(stored, proofsDir());
  return true;
}
