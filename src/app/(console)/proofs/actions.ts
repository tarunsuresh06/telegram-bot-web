"use server";

import { notFound, redirect } from "next/navigation";

import { gate } from "@/lib/auth/gate";
import { NotFoundError } from "@/lib/data/errors";
import { moveProof } from "@/lib/data/proofs";
import { setFlash } from "@/lib/flash";
import { removeProofAndFile, saveProofUpload } from "@/lib/proof-upload";

export async function uploadProof(form: FormData): Promise<void> {
  await gate("console");
  const error = await saveProofUpload(form);
  await setFlash(error ? "error" : "ok", error ?? "Proof image added.");
  redirect("/proofs");
}

export async function moveProofBy(proofId: number, direction: -1 | 1): Promise<void> {
  await gate("console");
  try {
    await moveProof(proofId, direction === -1 ? -1 : 1);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  redirect("/proofs");
}

export async function removeProofImage(proofId: number): Promise<void> {
  await gate("console");
  if (!(await removeProofAndFile(proofId))) notFound();
  await setFlash("ok", "Proof image removed.");
  redirect("/proofs");
}
