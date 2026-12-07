import { getUpiAccount } from "@/lib/data/upi";
import { mediaId, mediaRoute, notFoundResponse, sendImage } from "@/lib/media";
import { loadImage } from "@/lib/uploads";

export async function GET(_request: Request, { params }: RouteContext<"/media/upi/[id]">): Promise<Response> {
  return mediaRoute(async () => {
    const id = mediaId((await params).id);
    const account = id === null ? null : await getUpiAccount(id);
    if (!account) return notFoundResponse();
    return sendImage(await loadImage(account.qrPath, "qr"));
  });
}
