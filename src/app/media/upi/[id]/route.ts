import { gate } from "@/lib/auth/gate";
import { getUpiAccount } from "@/lib/data/upi";
import { mediaId, notFoundResponse, sendImage } from "@/lib/media";
import { qrDir, resolvedFile } from "@/lib/uploads";

export async function GET(_request: Request, { params }: RouteContext<"/media/upi/[id]">): Promise<Response> {
  await gate("media");
  const id = mediaId((await params).id);
  const account = id === null ? null : await getUpiAccount(id);
  if (!account) return notFoundResponse();
  return sendImage(await resolvedFile(account.qrPath, qrDir()));
}
