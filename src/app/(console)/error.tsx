"use client";

import { ErrorView } from "@/components/error-view";

export default function ConsoleError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorView retry={retry} />;
}
