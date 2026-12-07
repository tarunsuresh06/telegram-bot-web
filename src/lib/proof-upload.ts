import "server-only";

import { NotFoundError, UserError } from "./data/errors";
import { removeProof } from "./data/proofs";
import { readUpload, uploadImage } from "./uploads";

export async function saveProofUpload(form: FormData, actor: number): Promise<string | null> {
  const data = await readUpload(form.get("proof"));
  if (!data) return "Choose a proof image to upload.";
  try {
    if (!(await uploadImage(data, "proofs", actor))) throw new Error("Proof upload endpoint unavailable.");
    return null;
  } catch (error) {
    if (error instanceof UserError) return error.message;
    throw error;
  }
}

export async function removeProofImage(proofId: number, actor: number): Promise<boolean> {
  try {
    await removeProof(proofId, actor);
    return true;
  } catch (error) {
    if (error instanceof NotFoundError) return false;
    throw error;
  }
}
