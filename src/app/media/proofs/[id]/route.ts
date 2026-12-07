import { listProofImages } from "@/lib/data/proofs";
import { mediaId, mediaRoute, notFoundResponse, sendImage } from "@/lib/media";
import { loadImage } from "@/lib/uploads";

export async function GET(_request: Request, { params }: RouteContext<"/media/proofs/[id]">): Promise<Response> {
  return mediaRoute(async () => {
    const id = mediaId((await params).id);
    const image = id === null ? undefined : (await listProofImages()).find((item) => item.id === id);
    if (!image) return notFoundResponse();
    return sendImage(await loadImage(image.filePath, "proofs"));
  });
}
