"use client";

import { Button } from "@/components/ui/button";
import { Banner } from "./flash-list";

/** Shown when a page or a form submit fails unexpectedly. */
export function ErrorView({ retry }: { retry: () => void }) {
  return (
    <div className="max-w-[640px]">
      <h1 className="mb-1.5 text-[1.65rem] font-bold">That did not work</h1>
      <Banner
        kind="error"
        text="The shop service may be temporarily unavailable. Refresh to check the latest state."
      />
      <Button className="mt-5" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
