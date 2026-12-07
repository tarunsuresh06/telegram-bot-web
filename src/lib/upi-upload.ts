import "server-only";

import { saveUpiAccount } from "@/lib/data/upi";
import { uploadImage } from "@/lib/uploads";

export async function saveUpiWithQr(
  upiId: string, dailyPaymentLimit: number | null, isActive: boolean,
  data: Uint8Array | null, actor: number, id?: number,
) {
  const uploaded = data ? await uploadImage(data, "qr", actor) : null;
  if (data && !uploaded) throw new Error("QR upload endpoint unavailable.");
  const qrPath: string | undefined = uploaded ? await uploaded.json() : undefined;
  return saveUpiAccount({ upiId, dailyPaymentLimit, isActive, qrPath }, actor, id);
}
