import { gate } from "@/lib/auth/gate";
import { listProofImages } from "@/lib/data/proofs";
import { mediaId, notFoundResponse, sendImage } from "@/lib/media";
import { proofsDir, resolvedFile } from "@/lib/uploads";

export async function GET(_request: Request, { params }: RouteContext<"/media/proofs/[id]">): Promise<Response> {
  await gate("media");
  const id = mediaId((await params).id);
  const image = id === null ? undefined : (await listProofImages()).find((item) => item.id === id);
  if (!image) return notFoundResponse();
  return sendImage(await resolvedFile(image.filePath, proofsDir()));
}
