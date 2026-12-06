import { gate } from "@/lib/auth/gate";
import { getSettings } from "@/lib/data/settings";
import { listUpiAccounts } from "@/lib/data/upi";
import { sendImage } from "@/lib/media";
import { loadImage } from "@/lib/uploads";

/** The first UPI account's QR that exists, else the QR mirrored into settings. */
export async function GET(): Promise<Response> {
  await gate("media");
  for (const account of await listUpiAccounts()) {
    const file = await loadImage(account.qrPath, "qr");
    if (file) return sendImage(file);
  }
  return sendImage(await loadImage((await getSettings()).upiQrPath, "qr"));
}
