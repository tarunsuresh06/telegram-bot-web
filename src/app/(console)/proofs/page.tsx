import type { Metadata } from "next";

import { Quiet } from "@/components/display";
import { DropZone } from "@/components/drop-zone";
import { Field } from "@/components/field";
import { Flash } from "@/components/flash";
import { PageHead, Panel } from "@/components/page-head";
import { ZoomImage } from "@/components/zoom-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { gate } from "@/lib/auth/gate";
import { MAX_PROOF_IMAGES } from "@/lib/constants";
import { listProofImages } from "@/lib/data/proofs";
import { fileExists } from "@/lib/uploads";
import { moveProofBy, removeProofImage, uploadProof } from "./actions";

export const metadata: Metadata = { title: "Proofs" };

export default async function ProofsPage() {
  await gate("console");
  const images = await listProofImages();
  const proofs = await Promise.all(images.map(async (image) => ({ image, exists: await fileExists(image.filePath, "proofs") })));
  const used = proofs.length;
  return (
    <>
      <Flash />
      <PageHead
        title="Proof images"
        help={`Buyers receive these after they choose a plan. Maximum ${MAX_PROOF_IMAGES}.`}
        actions={
          <Badge variant={used >= MAX_PROOF_IMAGES ? "warn" : "neutral"}>
            {used} / {MAX_PROOF_IMAGES} slots used
          </Badge>
        }
      />
      <div className="flex flex-col gap-[18px]">
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>Gallery capacity</strong>
            <span className="text-[0.9rem] text-muted-foreground tabular-nums">
              {used} of {MAX_PROOF_IMAGES} images
            </span>
          </div>
          <div aria-hidden className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-900">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((used / MAX_PROOF_IMAGES) * 100)}%` }} />
          </div>
          {used < MAX_PROOF_IMAGES ? (
            <form action={uploadProof} className="mt-4">
              <Field label="Add image" htmlFor="proof-upload-input">
                <DropZone id="proof-upload-input" name="proof" title="Drop proof image here or click to browse" required />
              </Field>
              <Button type="submit" className="mt-3.5">
                Upload
              </Button>
            </form>
          ) : (
            <Quiet className="mt-3.5">Five proof images are already stored. Remove one before adding another.</Quiet>
          )}
        </Panel>

        {proofs.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4 max-[520px]:grid-cols-1">
            {proofs.map((item, index) => (
              <section key={item.image.id} className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
                {item.exists ? (
                  <ZoomImage
                    src={`/media/proofs/${item.image.id}`}
                    alt={`Proof ${index + 1}`}
                    className="aspect-[4/3] w-full border-b border-border bg-black"
                    imageClassName="object-cover"
                  />
                ) : (
                  <div className="grid aspect-[4/3] place-items-center border-b border-border bg-black">
                    <Quiet>Missing file</Quiet>
                  </div>
                )}
                <div className="flex flex-col gap-3 px-4 py-3.5">
                  <div>
                    <Badge variant="neutral">
                      Position {index + 1} of {proofs.length}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {index > 0 ? (
                      <form action={moveProofBy.bind(null, item.image.id, -1)}>
                        <Button variant="secondary" size="sm" type="submit">
                          Move up
                        </Button>
                      </form>
                    ) : null}
                    {index < proofs.length - 1 ? (
                      <form action={moveProofBy.bind(null, item.image.id, 1)}>
                        <Button variant="secondary" size="sm" type="submit">
                          Move down
                        </Button>
                      </form>
                    ) : null}
                    <form action={removeProofImage.bind(null, item.image.id)} className="ml-auto">
                      <Button variant="destructive" size="sm" type="submit">
                        Remove
                      </Button>
                    </form>
                  </div>
                </div>
              </section>
            ))}
          </div>
        ) : (
          <Panel className="p-7 text-center">
            <Quiet>No proof images.</Quiet>
          </Panel>
        )}
      </div>
    </>
  );
}
