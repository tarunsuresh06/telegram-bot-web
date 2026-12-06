import "server-only";

import { createUpiAccount } from "@/lib/data/upi";
import { deleteStoredFile, saveImage } from "@/lib/uploads";

export async function createUpiWithQr(upiId: string, limit: number | null, isActive: boolean, data: Uint8Array | null) {
  const qrPath = data ? await saveImage(data, "qr") : null;
  try {
    return await createUpiAccount(upiId, qrPath, limit, { isActive });
  } catch (error) {
    await deleteStoredFile(qrPath, "qr");
    throw error;
  }
}
