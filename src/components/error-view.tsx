"use client";

import { Button } from "@/components/ui/button";
import { Banner } from "./flash-list";

/**
 * Shown when a page or a form submit fails unexpectedly. The usual cause is an
 * upload over the request limit, which the server refuses before any form code runs.
 */
export function ErrorView({ retry }: { retry: () => void }) {
  return (
    <div className="max-w-[640px]">
      <h1 className="mb-1.5 text-[1.65rem] font-bold">That did not work</h1>
      <p className="mb-5 text-[0.9rem] text-subtle-foreground">Nothing was changed by the last step.</p>
      <Banner
        kind="error"
        text="The page could not finish. Images must be 5 MB or smaller. Try again, or refresh the page if this keeps happening."
      />
      <Button className="mt-5" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
